//! Local library for Windows (M5-T02, A-107): the SQLite database and the private files
//! (copied PDFs and Book cache) in the app data folder. The reader's `storage.ts` keeps the
//! same SQL and migrations as on Android; these commands only carry them to SQLite and disk.

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;

use rusqlite::types::{Value as SqlValue, ValueRef};
use rusqlite::{params_from_iter, Connection};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Number, Value};
use tauri::State;

pub const DATABASE_FILE: &str = "pagepace_library.db";

/// Where the library lives: the app data folder, or a throwaway folder in probe mode.
pub struct DataRoot(pub PathBuf);

#[derive(Default)]
pub struct Database(Mutex<Option<Connection>>);

/// An error the page can tell apart by `code` (the same codes as the Android plugins).
#[derive(Debug, Serialize, PartialEq)]
pub struct Failure {
    pub code: &'static str,
    pub message: String,
}

impl Failure {
    pub fn new(code: &'static str, message: impl ToString) -> Self {
        Self {
            code,
            message: message.to_string(),
        }
    }
}

impl From<rusqlite::Error> for Failure {
    fn from(error: rusqlite::Error) -> Self {
        match &error {
            rusqlite::Error::SqliteFailure(code, _)
                if code.code == rusqlite::ErrorCode::DiskFull =>
            {
                Failure::new("NO_SPACE", error)
            }
            _ => Failure::new("DATABASE_FAILED", error),
        }
    }
}

/// NO_SPACE when Windows says the disk is full; `other` for any other disk error.
pub fn io_failure(error: io::Error, other: &'static str) -> Failure {
    // 112 ERROR_DISK_FULL, 39 ERROR_HANDLE_DISK_FULL.
    let full = error.kind() == io::ErrorKind::StorageFull
        || matches!(error.raw_os_error(), Some(112) | Some(39));
    Failure::new(if full { "NO_SPACE" } else { other }, error)
}

#[derive(Deserialize)]
pub struct Migration {
    #[serde(rename = "toVersion")]
    pub to_version: i64,
    pub statements: Vec<String>,
}

/// A path inside the library folder: relative, without `..`, drive or root.
pub fn resolve(root: &Path, relative: &str) -> Result<PathBuf, Failure> {
    let path = Path::new(relative);
    let valid = !relative.is_empty()
        && path
            .components()
            .all(|component| matches!(component, Component::Normal(_)));
    if !valid {
        return Err(Failure::new(
            "BAD_PATH",
            format!("Not a library path: {relative}"),
        ));
    }
    Ok(root.join(path))
}

pub fn open_database(path: &Path, migrations: &[Migration]) -> Result<Connection, Failure> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| io_failure(error, "DATABASE_FAILED"))?;
    }
    let mut db = Connection::open(path)?;
    // WAL keeps readers going during a write; FULL syncs each commit (power loss keeps it).
    db.pragma_update(None, "journal_mode", "WAL")?;
    db.pragma_update(None, "synchronous", "FULL")?;
    db.pragma_update(None, "foreign_keys", true)?;
    db.busy_timeout(std::time::Duration::from_secs(5))?;
    migrate(&mut db, migrations)?;
    Ok(db)
}

/// Runs, each in its own transaction, the migrations newer than `PRAGMA user_version`.
pub fn migrate(db: &mut Connection, migrations: &[Migration]) -> Result<(), Failure> {
    let current: i64 = db.pragma_query_value(None, "user_version", |row| row.get(0))?;
    let mut pending: Vec<&Migration> = migrations
        .iter()
        .filter(|migration| migration.to_version > current)
        .collect();
    pending.sort_by_key(|migration| migration.to_version);
    for migration in pending {
        let transaction = db.transaction()?;
        for statement in &migration.statements {
            transaction.execute_batch(statement)?;
        }
        transaction.pragma_update(None, "user_version", migration.to_version)?;
        transaction.commit()?;
    }
    Ok(())
}

fn sql_value(value: &Value) -> Result<SqlValue, Failure> {
    Ok(match value {
        Value::Null => SqlValue::Null,
        Value::Bool(flag) => SqlValue::Integer(i64::from(*flag)),
        Value::Number(number) => match number.as_i64() {
            Some(integer) => SqlValue::Integer(integer),
            None => SqlValue::Real(number.as_f64().unwrap_or(f64::NAN)),
        },
        Value::String(text) => SqlValue::Text(text.clone()),
        _ => {
            return Err(Failure::new(
                "BAD_VALUE",
                "SQL values are null, numbers or text",
            ))
        }
    })
}

fn json_value(value: ValueRef<'_>) -> Value {
    match value {
        ValueRef::Null => Value::Null,
        ValueRef::Integer(integer) => Value::from(integer),
        ValueRef::Real(real) => Number::from_f64(real)
            .map(Value::Number)
            .unwrap_or(Value::Null),
        ValueRef::Text(text) => Value::String(String::from_utf8_lossy(text).into_owned()),
        ValueRef::Blob(bytes) => Value::from(bytes.to_vec()),
    }
}

pub fn query(
    db: &Connection,
    sql: &str,
    values: &[Value],
) -> Result<Vec<Map<String, Value>>, Failure> {
    let params = values
        .iter()
        .map(sql_value)
        .collect::<Result<Vec<_>, _>>()?;
    let mut statement = db.prepare(sql)?;
    let names: Vec<String> = statement
        .column_names()
        .into_iter()
        .map(String::from)
        .collect();
    let mut rows = statement.query(params_from_iter(params))?;
    let mut result = Vec::new();
    while let Some(row) = rows.next()? {
        let mut object = Map::new();
        for (index, name) in names.iter().enumerate() {
            object.insert(name.clone(), json_value(row.get_ref(index)?));
        }
        result.push(object);
    }
    Ok(result)
}

pub fn run(db: &Connection, sql: &str, values: &[Value]) -> Result<usize, Failure> {
    let params = values
        .iter()
        .map(sql_value)
        .collect::<Result<Vec<_>, _>>()?;
    Ok(db.execute(sql, params_from_iter(params))?)
}

/// Writes next to the target, syncs and renames over it: a failure leaves the old file whole.
pub fn write_atomically(path: &Path, contents: &[u8]) -> Result<(), Failure> {
    let parent = path
        .parent()
        .ok_or_else(|| Failure::new("BAD_PATH", "No parent folder"))?;
    fs::create_dir_all(parent).map_err(|error| io_failure(error, "WRITE_FAILED"))?;
    let temporary = path.with_extension("part");
    let written = File::create(&temporary).and_then(|mut file| {
        file.write_all(contents)?;
        file.sync_all()
    });
    let published = written.and_then(|()| fs::rename(&temporary, path));
    if let Err(error) = published {
        let _ = fs::remove_file(&temporary);
        return Err(io_failure(error, "WRITE_FAILED"));
    }
    Ok(())
}

fn with_db<T>(
    database: &Database,
    action: impl FnOnce(&Connection) -> Result<T, Failure>,
) -> Result<T, Failure> {
    let guard = database
        .0
        .lock()
        .map_err(|_| Failure::new("DATABASE_FAILED", "Lock poisoned"))?;
    let db = guard
        .as_ref()
        .ok_or_else(|| Failure::new("DATABASE_FAILED", "Library not open"))?;
    action(db)
}

#[tauri::command]
pub fn library_data_dir(root: State<'_, DataRoot>) -> String {
    root.0.display().to_string()
}

#[tauri::command(async)]
pub fn library_open(
    root: State<'_, DataRoot>,
    database: State<'_, Database>,
    migrations: Vec<Migration>,
) -> Result<(), Failure> {
    let mut guard = database
        .0
        .lock()
        .map_err(|_| Failure::new("DATABASE_FAILED", "Lock poisoned"))?;
    match guard.as_mut() {
        // A page reload asks again: only newer migrations run.
        Some(db) => migrate(db, &migrations),
        None => {
            *guard = Some(open_database(&root.0.join(DATABASE_FILE), &migrations)?);
            Ok(())
        }
    }
}

#[tauri::command(async)]
pub fn library_query(
    database: State<'_, Database>,
    sql: String,
    values: Vec<Value>,
) -> Result<Vec<Map<String, Value>>, Failure> {
    with_db(&database, |db| query(db, &sql, &values))
}

#[tauri::command(async)]
pub fn library_run(
    database: State<'_, Database>,
    sql: String,
    values: Vec<Value>,
) -> Result<usize, Failure> {
    with_db(&database, |db| run(db, &sql, &values))
}

#[tauri::command(async)]
pub fn library_read_text(root: State<'_, DataRoot>, path: String) -> Result<String, Failure> {
    fs::read_to_string(resolve(&root.0, &path)?).map_err(|error| io_failure(error, "READ_FAILED"))
}

#[tauri::command(async)]
pub fn library_write_text(
    root: State<'_, DataRoot>,
    path: String,
    data: String,
) -> Result<(), Failure> {
    write_atomically(&resolve(&root.0, &path)?, data.as_bytes())
}

#[tauri::command(async)]
pub fn library_remove_file(root: State<'_, DataRoot>, path: String) -> Result<(), Failure> {
    match fs::remove_file(resolve(&root.0, &path)?) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => {
            Err(io_failure(error, "REMOVE_FAILED"))
        }
        _ => Ok(()),
    }
}

#[tauri::command(async)]
pub fn library_file_size(root: State<'_, DataRoot>, path: String) -> Result<Option<u64>, Failure> {
    Ok(fs::metadata(resolve(&root.0, &path)?)
        .ok()
        .map(|metadata| metadata.len()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn migrations() -> Vec<Migration> {
        vec![
            Migration {
                to_version: 1,
                statements: vec![
                    "CREATE TABLE books (id TEXT PRIMARY KEY, title TEXT, size REAL);".into(),
                ],
            },
            Migration {
                to_version: 2,
                statements: vec![
                    "ALTER TABLE books ADD COLUMN tagIds TEXT NOT NULL DEFAULT '[]';".into(),
                ],
            },
        ]
    }

    #[test]
    fn keeps_rows_and_version_after_reopening() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library").join(DATABASE_FILE);
        {
            let db = open_database(&path, &migrations()).unwrap();
            run(
                &db,
                "INSERT INTO books (id, title, size) VALUES (?, ?, ?);",
                &[json!("a"), json!("Título"), json!(1.5)],
            )
            .unwrap();
        }
        let db = open_database(&path, &migrations()).unwrap();
        let version: i64 = db
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap();
        assert_eq!(version, 2);
        let rows = query(
            &db,
            "SELECT id, title, size, tagIds, NULL AS missing FROM books WHERE id = ?;",
            &[json!("a")],
        )
        .unwrap();
        assert_eq!(
            Value::Object(rows[0].clone()),
            json!({ "id": "a", "title": "Título", "size": 1.5, "tagIds": "[]", "missing": null })
        );
        // The SQLite build has the JSON functions and unixepoch() that storage.ts uses.
        let rows = query(&db, "SELECT json_group_array(value) AS tags, unixepoch() > 0 AS now FROM json_each('[1,2]');", &[]).unwrap();
        assert_eq!(rows[0]["tags"], json!("[1,2]"));
        assert_eq!(rows[0]["now"], json!(1));
    }

    #[test]
    fn a_failed_migration_changes_nothing() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(DATABASE_FILE);
        let broken = vec![
            Migration {
                to_version: 1,
                statements: vec!["CREATE TABLE books (id TEXT);".into()],
            },
            Migration {
                to_version: 2,
                statements: vec!["CREATE TABLE tags (id TEXT);".into(), "NOT SQL;".into()],
            },
        ];
        assert_eq!(
            open_database(&path, &broken).unwrap_err().code,
            "DATABASE_FAILED"
        );
        let db = Connection::open(&path).unwrap();
        let version: i64 = db
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap();
        assert_eq!(version, 1);
        assert!(query(
            &db,
            "SELECT name FROM sqlite_master WHERE name = 'tags';",
            &[]
        )
        .unwrap()
        .is_empty());
    }

    #[test]
    fn refuses_paths_outside_the_library() {
        let root = Path::new("C:/data");
        assert!(resolve(root, "books/a.0.json").is_ok());
        for path in [
            "",
            "../a.json",
            "books/../../a.json",
            "C:/Windows/a.json",
            "/a.json",
            "\\\\server\\a",
        ] {
            assert_eq!(resolve(root, path).unwrap_err().code, "BAD_PATH", "{path}");
        }
    }

    #[test]
    fn a_failed_write_keeps_the_previous_file() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("books").join("a.0.json");
        write_atomically(&target, b"first").unwrap();
        // A folder where the temporary file should go makes the write fail midway.
        fs::create_dir(target.with_extension("part")).unwrap();
        assert_eq!(
            write_atomically(&target, b"second").unwrap_err().code,
            "WRITE_FAILED"
        );
        assert_eq!(fs::read_to_string(&target).unwrap(), "first");
    }

    #[test]
    fn a_full_disk_is_no_space() {
        let full = io::Error::from_raw_os_error(112);
        assert_eq!(io_failure(full, "WRITE_FAILED").code, "NO_SPACE");
        let other = io::Error::from(io::ErrorKind::PermissionDenied);
        assert_eq!(io_failure(other, "WRITE_FAILED").code, "WRITE_FAILED");
    }
}
