//! Backup and restore of the local library on Windows (M5-T04, A-111). A backup is a plain
//! folder the person picks: a consistent copy of the database (`VACUUM INTO`), the private
//! PDFs and Book cache, the reader settings the page sends and a manifest written last, so a
//! folder without a manifest is never a finished backup. Restoring checks the copy, stages
//! it inside the library folder and swaps it in with the database closed; the library of
//! before stays whole in `before-restore` until the next restore.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_dialog::DialogExt;

use crate::import::Importer;
use crate::library::{io_failure, open_database, DataRoot, Database, Failure, DATABASE_FILE};

pub const MANIFEST_FILE: &str = "pagepace-backup.json";
pub const SETTINGS_FILE: &str = "settings.json";
/// Where the library of before a restore waits, inside the library folder.
pub const PREVIOUS_DIR: &str = "before-restore";
const INCOMING_DIR: &str = ".restore-incoming";
const FORMAT: u32 = 1;
const APP: &str = "PagePace";
/// The folders of private files that travel with the database.
const FOLDERS: [&str; 2] = ["pdfs", "books"];
/// What a restore takes out of the library folder (the WebView profile and the rest stay).
const LIBRARY_ITEMS: [&str; 5] = [
    DATABASE_FILE,
    "pagepace_library.db-wal",
    "pagepace_library.db-shm",
    "pdfs",
    "books",
];

#[derive(Debug, Serialize, Deserialize, PartialEq)]
pub struct Manifest {
    pub format: u32,
    pub app: String,
    #[serde(rename = "appVersion")]
    pub app_version: String,
    #[serde(rename = "schemaVersion")]
    pub schema_version: i64,
    pub books: i64,
    pub annotations: i64,
}

/// What the page shows about a backup: where it is and what it holds.
#[derive(Debug, Serialize, PartialEq)]
pub struct Summary {
    pub path: String,
    pub books: i64,
    pub annotations: i64,
    #[serde(rename = "schemaVersion")]
    pub schema_version: i64,
}

fn summary(path: &Path, manifest: &Manifest) -> Summary {
    Summary {
        path: path.display().to_string(),
        books: manifest.books,
        annotations: manifest.annotations,
        schema_version: manifest.schema_version,
    }
}

/// A folder name Windows accepts, from the name the page proposes (with the date).
fn folder_name(name: &str) -> String {
    let clean: String = name
        .chars()
        .filter(|c| !c.is_control() && !r#"<>:"/\|?*"#.contains(*c))
        .collect();
    let clean = clean.trim().trim_end_matches('.').trim().to_string();
    if clean.is_empty() {
        APP.to_string()
    } else {
        clean
    }
}

/// `name`, or `name (2)`, `name (3)`... whichever does not exist yet in `parent`.
fn free_folder(parent: &Path, name: &str) -> Result<PathBuf, Failure> {
    (1..100)
        .map(|n| match n {
            1 => parent.join(name),
            _ => parent.join(format!("{name} ({n})")),
        })
        .find(|path| !path.exists())
        .ok_or_else(|| Failure::new("BACKUP_FAILED", "Too many backups with this name"))
}

/// Copies the files of `from` into `to`, folders included; leftovers `.part` stay behind.
fn copy_tree(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    if !from.exists() {
        return Ok(());
    }
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_tree(&entry.path(), &target)?;
        } else if entry.path().extension().is_some_and(|ext| ext == "part") {
            continue;
        } else {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

fn remove_any(path: &Path) -> io::Result<()> {
    match fs::symlink_metadata(path) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
        Ok(meta) if meta.is_dir() => fs::remove_dir_all(path),
        Ok(_) => fs::remove_file(path),
    }
}

fn counts(db: &Connection) -> Result<(i64, i64, i64), Failure> {
    let version = db.pragma_query_value(None, "user_version", |row| row.get(0))?;
    let count = |table: &str| -> Result<i64, Failure> {
        let exists: i64 = db.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = ?1;",
            [table],
            |row| row.get(0),
        )?;
        if exists == 0 {
            return Ok(0);
        }
        Ok(db.query_row(&format!("SELECT COUNT(*) FROM {table};"), [], |row| {
            row.get(0)
        })?)
    };
    Ok((
        version,
        count("library_books")?,
        count("library_annotations")?,
    ))
}

/// Writes a backup of the library in a new folder of `parent`; returns where and what.
pub fn create(
    root: &Path,
    db: &Connection,
    parent: &Path,
    name: &str,
    settings: &str,
    app_version: &str,
) -> Result<Summary, Failure> {
    let target = free_folder(parent, &folder_name(name))?;
    let staging = parent.join(format!(
        ".{}.part",
        target.file_name().unwrap().to_string_lossy()
    ));
    let written = (|| {
        remove_any(&staging).map_err(|error| io_failure(error, "BACKUP_FAILED"))?;
        fs::create_dir_all(&staging).map_err(|error| io_failure(error, "BACKUP_FAILED"))?;
        // One consistent copy of the database, even while the page keeps writing.
        let copy = staging.join(DATABASE_FILE);
        db.execute("VACUUM INTO ?1;", [copy.to_string_lossy()])?;
        let snapshot = Connection::open_with_flags(&copy, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let (schema_version, books, annotations) = counts(&snapshot)?;
        drop(snapshot);
        for folder in FOLDERS {
            copy_tree(&root.join(folder), &staging.join(folder))
                .map_err(|error| io_failure(error, "BACKUP_FAILED"))?;
        }
        let manifest = Manifest {
            format: FORMAT,
            app: APP.to_string(),
            app_version: app_version.to_string(),
            schema_version,
            books,
            annotations,
        };
        fs::write(staging.join(SETTINGS_FILE), settings)
            .map_err(|error| io_failure(error, "BACKUP_FAILED"))?;
        // The manifest goes last: a folder without it never passes as a backup.
        let json = serde_json::to_vec_pretty(&manifest)
            .map_err(|error| Failure::new("BACKUP_FAILED", error))?;
        fs::write(staging.join(MANIFEST_FILE), json)
            .map_err(|error| io_failure(error, "BACKUP_FAILED"))?;
        fs::rename(&staging, &target).map_err(|error| io_failure(error, "BACKUP_FAILED"))?;
        Ok(summary(&target, &manifest))
    })();
    if written.is_err() {
        let _ = remove_any(&staging);
    }
    written
}

/// Checks that `folder` is a whole backup this version can open.
pub fn inspect(folder: &Path, max_version: i64) -> Result<Summary, Failure> {
    let not_backup = || Failure::new("NOT_A_BACKUP", "This folder is not a PagePace backup");
    let text = fs::read_to_string(folder.join(MANIFEST_FILE)).map_err(|_| not_backup())?;
    let manifest: Manifest = serde_json::from_str(&text).map_err(|_| not_backup())?;
    if manifest.app != APP {
        return Err(not_backup());
    }
    if manifest.format > FORMAT || manifest.schema_version > max_version {
        return Err(Failure::new(
            "TOO_NEW",
            "This backup comes from a newer PagePace",
        ));
    }
    let corrupt = |message: String| Failure::new("CORRUPT_BACKUP", message);
    let path = folder.join(DATABASE_FILE);
    if !path.is_file() {
        return Err(corrupt("The backup has no database".into()));
    }
    let db = Connection::open_with_flags(&path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|error| corrupt(error.to_string()))?;
    let check: String = db
        .query_row("PRAGMA quick_check;", [], |row| row.get(0))
        .map_err(|error| corrupt(error.to_string()))?;
    let (version, _, _) = counts(&db).map_err(|failure| corrupt(failure.message))?;
    if check != "ok" || version != manifest.schema_version {
        return Err(corrupt(format!("Database check: {check}")));
    }
    Ok(summary(folder, &manifest))
}

/// Moves each item of `names` that exists from `from` to `to`; returns the ones moved.
fn move_items(from: &Path, to: &Path, names: &[&str]) -> Result<Vec<String>, io::Error> {
    let mut moved = Vec::new();
    for name in names {
        let source = from.join(name);
        if source.exists() {
            if let Err(error) = fs::rename(&source, to.join(name)) {
                // Put back what already moved, so the folder is as it was.
                for done in moved.iter().rev() {
                    let _ = fs::rename(to.join(done), from.join(done));
                }
                return Err(error);
            }
            moved.push(name.to_string());
        }
    }
    Ok(moved)
}

/// Replaces the library in `root` with the backup in `folder`; the database must be closed.
/// Returns the settings saved with the backup. Any failure leaves the library as it was.
pub fn restore(root: &Path, folder: &Path, max_version: i64) -> Result<String, Failure> {
    inspect(folder, max_version)?;
    let failed = |error: io::Error| io_failure(error, "RESTORE_FAILED");
    let incoming = root.join(INCOMING_DIR);
    remove_any(&incoming).map_err(failed)?;
    let staged = (|| {
        fs::create_dir_all(&incoming)?;
        fs::copy(folder.join(DATABASE_FILE), incoming.join(DATABASE_FILE))?;
        for name in FOLDERS {
            copy_tree(&folder.join(name), &incoming.join(name))?;
        }
        Ok(())
    })();
    if let Err(error) = staged {
        let _ = remove_any(&incoming);
        return Err(failed(error));
    }
    let settings = fs::read_to_string(folder.join(SETTINGS_FILE)).unwrap_or_else(|_| "{}".into());

    let previous = root.join(PREVIOUS_DIR);
    let swapped = (|| {
        remove_any(&previous)?;
        fs::create_dir_all(&previous)?;
        let moved_out = move_items(root, &previous, &LIBRARY_ITEMS)?;
        if let Err(error) = move_items(&incoming, root, &LIBRARY_ITEMS) {
            let names: Vec<&str> = moved_out.iter().map(String::as_str).collect();
            let _ = move_items(&previous, root, &names);
            return Err(error);
        }
        Ok(())
    })();
    let _ = remove_any(&incoming);
    swapped.map_err(failed)?;
    Ok(settings)
}

fn pick_folder<R: Runtime>(app: &AppHandle<R>, folder: Option<String>) -> Option<PathBuf> {
    match folder {
        Some(folder) => Some(PathBuf::from(folder)),
        None => app
            .dialog()
            .file()
            .blocking_pick_folder()
            .and_then(|picked| picked.into_path().ok()),
    }
}

/// Asks where to save (unless the probe gives `folder`) and writes the backup there.
#[tauri::command(async)]
pub fn backup_create<R: Runtime>(
    app: AppHandle<R>,
    root: State<'_, DataRoot>,
    database: State<'_, Database>,
    name: String,
    settings: String,
    folder: Option<String>,
) -> Result<Option<Summary>, Failure> {
    let Some(parent) = pick_folder(&app, folder) else {
        return Ok(None);
    };
    let version = app.package_info().version.to_string();
    let guard = database
        .0
        .lock()
        .map_err(|_| Failure::new("DATABASE_FAILED", "Lock poisoned"))?;
    let db = guard
        .as_ref()
        .ok_or_else(|| Failure::new("DATABASE_FAILED", "Library not open"))?;
    create(&root.0, db, &parent, &name, &settings, &version).map(Some)
}

/// Asks for a backup folder (unless the probe gives `folder`) and says what it holds.
#[tauri::command(async)]
pub fn backup_inspect<R: Runtime>(
    app: AppHandle<R>,
    folder: Option<String>,
    max_version: i64,
) -> Result<Option<Summary>, Failure> {
    match pick_folder(&app, folder) {
        Some(folder) => inspect(&folder, max_version).map(Some),
        None => Ok(None),
    }
}

/// Swaps the backup in; the page then writes the returned settings and reloads.
#[tauri::command(async)]
pub fn backup_restore(
    root: State<'_, DataRoot>,
    database: State<'_, Database>,
    importer: State<'_, Importer>,
    path: String,
    max_version: i64,
) -> Result<String, Failure> {
    if importer.is_busy() {
        return Err(Failure::new("BUSY", "A PDF is being imported"));
    }
    let mut guard = database
        .0
        .lock()
        .map_err(|_| Failure::new("DATABASE_FAILED", "Lock poisoned"))?;
    // Closing the connection folds the WAL into the database file before it moves.
    drop(guard.take());
    let restored = restore(&root.0, Path::new(&path), max_version);
    // The library opens again here, restored or not; its migrations already ran.
    *guard = Some(open_database(&root.0.join(DATABASE_FILE), &[])?);
    restored
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::library::{query, run, Migration};
    use serde_json::json;

    fn migrations() -> Vec<Migration> {
        vec![Migration {
            to_version: 7,
            statements: vec![
                "CREATE TABLE library_books (id TEXT PRIMARY KEY, title TEXT);".into(),
                "CREATE TABLE library_annotations (id TEXT PRIMARY KEY, bookId TEXT);".into(),
            ],
        }]
    }

    fn library(root: &Path, title: &str) -> Connection {
        let db = open_database(&root.join(DATABASE_FILE), &migrations()).unwrap();
        run(
            &db,
            "INSERT INTO library_books (id, title) VALUES ('a', ?);",
            &[json!(title)],
        )
        .unwrap();
        run(
            &db,
            "INSERT INTO library_annotations (id, bookId) VALUES ('n1', 'a'), ('n2', 'a');",
            &[],
        )
        .unwrap();
        fs::create_dir_all(root.join("pdfs")).unwrap();
        fs::write(root.join("pdfs").join("a.pdf"), title).unwrap();
        fs::create_dir_all(root.join("books")).unwrap();
        fs::write(root.join("books").join("a.0.json"), "{}").unwrap();
        db
    }

    fn title(root: &Path) -> String {
        let db = open_database(&root.join(DATABASE_FILE), &[]).unwrap();
        query(&db, "SELECT title FROM library_books;", &[]).unwrap()[0]["title"]
            .as_str()
            .unwrap()
            .to_string()
    }

    #[test]
    fn backs_up_and_restores_the_library() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("library");
        let out = dir.path().join("Documents");
        fs::create_dir_all(&out).unwrap();
        let db = library(&root, "Original");
        let saved = create(&root, &db, &out, "PagePace 2026-12-18", r#"{"k":"v"}"#, "1.0.0")
            .unwrap();
        assert_eq!((saved.books, saved.annotations, saved.schema_version), (1, 2, 7));
        assert!(saved.path.ends_with("PagePace 2026-12-18"));
        // A second backup with the same name gets a folder of its own.
        let again = create(&root, &db, &out, "PagePace 2026-12-18", "{}", "1.0.0").unwrap();
        assert!(again.path.ends_with("PagePace 2026-12-18 (2)"));

        run(&db, "UPDATE library_books SET title = 'Mudado';", &[]).unwrap();
        fs::write(root.join("pdfs").join("b.pdf"), "new").unwrap();
        drop(db);
        let settings = restore(&root, Path::new(&saved.path), 7).unwrap();
        assert_eq!(settings, r#"{"k":"v"}"#);
        assert_eq!(title(&root), "Original");
        assert_eq!(fs::read_to_string(root.join("pdfs").join("a.pdf")).unwrap(), "Original");
        assert!(!root.join("pdfs").join("b.pdf").exists());
        // The library of before waits in its own folder.
        assert!(root.join(PREVIOUS_DIR).join("pdfs").join("b.pdf").exists());
        assert!(!root.join(INCOMING_DIR).exists());
    }

    #[test]
    fn refuses_what_is_not_a_whole_backup() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("library");
        let db = library(&root, "Original");
        assert_eq!(inspect(dir.path(), 7).unwrap_err().code, "NOT_A_BACKUP");
        let saved = create(&root, &db, dir.path(), "copy", "{}", "1.0.0").unwrap();
        // A backup from a newer schema is refused before anything changes.
        assert_eq!(inspect(Path::new(&saved.path), 6).unwrap_err().code, "TOO_NEW");
        assert_eq!(
            restore(&root, Path::new(&saved.path), 6).unwrap_err().code,
            "TOO_NEW"
        );
        drop(db);
        assert_eq!(title(&root), "Original");
        fs::write(Path::new(&saved.path).join(DATABASE_FILE), "not a database").unwrap();
        assert_eq!(
            inspect(Path::new(&saved.path), 7).unwrap_err().code,
            "CORRUPT_BACKUP"
        );
    }

    #[test]
    fn a_failed_swap_puts_back_what_moved() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("library");
        drop(library(&root, "Atual"));
        // A folder already in the way stops the move after the database went.
        let away = dir.path().join("away");
        fs::create_dir_all(away.join("pdfs").join("x")).unwrap();
        assert!(move_items(&root, &away, &LIBRARY_ITEMS).is_err());
        assert!(!away.join(DATABASE_FILE).exists());
        assert!(root.join("pdfs").join("a.pdf").exists());
        assert_eq!(title(&root), "Atual");
    }

    #[test]
    fn names_the_folder_for_windows() {
        assert_eq!(folder_name("PagePace: cópia 18/12"), "PagePace cópia 1812");
        assert_eq!(folder_name(" ... "), "PagePace");
    }
}
