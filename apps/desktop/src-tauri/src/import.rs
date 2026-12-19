//! PDF import for Windows (M5-T02): the same steps as the Android `PdfImport` plugin. The
//! picked files wait in a queue; each one is copied to `pdfs/<sha256>.pdf` in the library
//! folder while its hash is computed, so the book no longer depends on the original file.

use std::collections::VecDeque;
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, DragDropEvent, Manager, Runtime, State, Window};
use tauri_plugin_dialog::DialogExt;

use crate::library::{io_failure, DataRoot, Failure};

const CHUNK: usize = 64 * 1024;

#[derive(Default)]
pub struct Importer {
    queue: Mutex<VecDeque<PathBuf>>,
    /// PDFs dropped on the window, waiting for the page to accept them (M5D-T05).
    dropped: Mutex<Vec<PathBuf>>,
    active: Mutex<Option<Published>>,
    busy: AtomicBool,
    cancelled: AtomicBool,
    counter: AtomicU64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Published {
    pub id: String,
    pub path: PathBuf,
    /// False when the library already had this PDF (same hash).
    pub created: bool,
}

/// What `copyNext` gives the page: the `CopiedPdf` of `import.ts`.
#[derive(Debug, Serialize, PartialEq)]
pub struct CopiedPdf {
    pub id: String,
    pub title: String,
    #[serde(rename = "pdfPath")]
    pub pdf_path: String,
    #[serde(rename = "fileName", skip_serializing_if = "Option::is_none")]
    pub file_name: Option<String>,
}

impl Importer {
    pub fn enqueue(&self, paths: impl IntoIterator<Item = PathBuf>) -> usize {
        let mut queue = self.queue.lock().unwrap();
        queue.extend(paths);
        queue.len()
    }

    /// True while a PDF is copied or waits to be copied (M5-T04: no restore meanwhile).
    pub fn is_busy(&self) -> bool {
        self.busy.load(Ordering::SeqCst) || !self.queue.lock().unwrap().is_empty()
    }
}

/// Streams `input` into `output`, checking the cancel flag between chunks; returns the hash.
pub fn copy_hashing(
    input: &mut impl Read,
    output: &mut impl Write,
    cancelled: &AtomicBool,
) -> io::Result<String> {
    let mut hasher = Sha256::new();
    let mut buffer = vec![0; CHUNK];
    loop {
        if cancelled.load(Ordering::SeqCst) {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "cancelled"));
        }
        let read = input.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
        output.write_all(&buffer[..read])?;
    }
    let digest = hasher.finalize();
    Ok(digest.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// Copies one PDF into `root/pdfs`. A partial copy never stays behind.
pub fn copy_pdf(
    source: &Path,
    root: &Path,
    part_name: &str,
    cancelled: &AtomicBool,
) -> Result<Published, Failure> {
    let folder = root.join("pdfs");
    let partial = folder.join(part_name);
    let copied = (|| {
        fs::create_dir_all(&folder)?;
        let mut input = File::open(source)?;
        let mut output = File::create(&partial)?;
        let id = copy_hashing(&mut input, &mut output, cancelled)?;
        output.sync_all()?;
        Ok::<_, io::Error>(id)
    })();
    let id = match copied {
        Ok(id) => id,
        Err(error) => {
            let _ = fs::remove_file(&partial);
            if cancelled.load(Ordering::SeqCst) {
                return Err(Failure::new("CANCELLED", "Import cancelled"));
            }
            return Err(io_failure(error, "COPY_FAILED"));
        }
    };
    let path = folder.join(format!("{id}.pdf"));
    if cancelled.load(Ordering::SeqCst) {
        let _ = fs::remove_file(&partial);
        return Err(Failure::new("CANCELLED", "Import cancelled"));
    }
    if path.exists() {
        let _ = fs::remove_file(&partial);
        return Ok(Published {
            id,
            path,
            created: false,
        });
    }
    if let Err(error) = fs::rename(&partial, &path) {
        let _ = fs::remove_file(&partial);
        return Err(io_failure(error, "COPY_FAILED"));
    }
    Ok(Published {
        id,
        path,
        created: true,
    })
}

pub fn copied_record(source: &Path, published: &Published) -> CopiedPdf {
    let file_name = source
        .file_name()
        .map(|name| name.to_string_lossy().into_owned());
    let name = file_name.clone().unwrap_or_default();
    let title = match name.len().checked_sub(4) {
        Some(end) if name.is_char_boundary(end) && name[end..].eq_ignore_ascii_case(".pdf") => {
            &name[..end]
        }
        _ => name.as_str(),
    };
    CopiedPdf {
        id: published.id.clone(),
        title: title.trim().to_string(),
        pdf_path: format!("pdfs/{}.pdf", published.id),
        file_name: file_name.filter(|name| !name.is_empty()),
    }
}

pub fn is_pdf(path: &Path) -> bool {
    path.is_file()
        && path
            .extension()
            .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"))
}

/// Splits dragged paths into PDFs and everything else.
pub fn split_dragged(paths: &[PathBuf]) -> (Vec<PathBuf>, usize) {
    let pdfs: Vec<PathBuf> = paths.iter().filter(|path| is_pdf(path)).cloned().collect();
    let others = paths.len() - pdfs.len();
    (pdfs, others)
}

/// Files dragged over the window (TELAS-pc §11). The page shows "Solte para adicionar" and,
/// on a drop, decides whether to take the PDFs (never inside a reader) with
/// `import_take_dropped`. The call goes through `eval`, so no event permission is needed.
pub fn drag_drop<R: Runtime>(window: &Window<R>, event: &DragDropEvent) {
    let importer = window.state::<Importer>();
    let (kind, pdfs, others) = match event {
        DragDropEvent::Enter { paths, .. } => {
            let (pdfs, others) = split_dragged(paths);
            ("enter", pdfs.len(), others)
        }
        DragDropEvent::Drop { paths, .. } => {
            let (pdfs, others) = split_dragged(paths);
            let count = pdfs.len();
            *importer.dropped.lock().unwrap() = pdfs;
            ("drop", count, others)
        }
        DragDropEvent::Leave => ("leave", 0, 0),
        _ => return,
    };
    if let Some(webview) = window.get_webview_window(window.label()) {
        let _ = webview.eval(format!(
            "window.__pagepaceDrag && window.__pagepaceDrag({kind:?}, {pdfs}, {others})"
        ));
    }
}

/// Moves the dropped PDFs to the import queue; returns how many PDFs now wait to be copied.
#[tauri::command]
pub fn import_take_dropped(importer: State<'_, Importer>) -> usize {
    let dropped = std::mem::take(&mut *importer.dropped.lock().unwrap());
    if dropped.is_empty() {
        return 0;
    }
    importer.enqueue(dropped)
}

/// Opens the Windows file picker; returns how many PDFs now wait to be copied.
#[tauri::command(async)]
pub fn import_pick<R: Runtime>(app: AppHandle<R>, importer: State<'_, Importer>) -> usize {
    let picked = app
        .dialog()
        .file()
        .add_filter("PDF", &["pdf"])
        .blocking_pick_files();
    let paths = picked
        .unwrap_or_default()
        .into_iter()
        .filter_map(|file| file.into_path().ok());
    importer.enqueue(paths)
}

#[tauri::command(async)]
pub fn import_copy_next(
    root: State<'_, DataRoot>,
    importer: State<'_, Importer>,
) -> Result<Option<CopiedPdf>, Failure> {
    if importer.busy.swap(true, Ordering::SeqCst) {
        return Err(Failure::new("BUSY", "Another PDF is being imported"));
    }
    let Some(source) = importer.queue.lock().unwrap().pop_front() else {
        importer.busy.store(false, Ordering::SeqCst);
        return Ok(None);
    };
    importer.cancelled.store(false, Ordering::SeqCst);
    let part = format!(
        ".import-{}.part",
        importer.counter.fetch_add(1, Ordering::SeqCst)
    );
    match copy_pdf(&source, &root.0, &part, &importer.cancelled) {
        Ok(published) => {
            let record = copied_record(&source, &published);
            *importer.active.lock().unwrap() = Some(published);
            Ok(Some(record))
        }
        Err(failure) => {
            importer.busy.store(false, Ordering::SeqCst);
            Err(failure)
        }
    }
}

/// Keeps or drops the copy once the page decided (a duplicate or a failed save drops it).
#[tauri::command(async)]
pub fn import_finish(importer: State<'_, Importer>, id: String, keep: bool) -> Result<(), Failure> {
    let mut active = importer.active.lock().unwrap();
    let Some(published) = active.take().filter(|published| published.id == id) else {
        return Err(Failure::new("NO_IMPORT", "No matching PDF import"));
    };
    importer.busy.store(false, Ordering::SeqCst);
    if published.created && !keep {
        if let Err(error) = fs::remove_file(&published.path) {
            if error.kind() != io::ErrorKind::NotFound {
                return Err(io_failure(error, "REMOVE_FAILED"));
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn import_cancel(importer: State<'_, Importer>) {
    importer.cancelled.store(true, Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &[u8] = b"%PDF-1.4 sample bytes";

    fn hash(bytes: &[u8]) -> String {
        Sha256::digest(bytes)
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect()
    }

    #[test]
    fn the_copy_stays_after_the_source_moves() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("Downloads").join("Meu Livro.PDF");
        fs::create_dir_all(source.parent().unwrap()).unwrap();
        fs::write(&source, SAMPLE).unwrap();
        let root = dir.path().join("data");
        let flag = AtomicBool::new(false);

        let published = copy_pdf(&source, &root, ".import-0.part", &flag).unwrap();
        assert!(published.created);
        assert_eq!(published.id, hash(SAMPLE));
        let record = copied_record(&source, &published);
        assert_eq!(record.title, "Meu Livro");
        assert_eq!(record.file_name.as_deref(), Some("Meu Livro.PDF"));
        assert_eq!(record.pdf_path, format!("pdfs/{}.pdf", published.id));

        let moved = dir.path().join("Elsewhere.pdf");
        fs::rename(&source, &moved).unwrap();
        fs::remove_file(&moved).unwrap();
        assert_eq!(fs::read(root.join(&record.pdf_path)).unwrap(), SAMPLE);
        // Only the published copy is left in the folder.
        assert_eq!(fs::read_dir(root.join("pdfs")).unwrap().count(), 1);
    }

    #[test]
    fn the_same_pdf_twice_is_not_created_again() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("a.pdf");
        fs::write(&source, SAMPLE).unwrap();
        let flag = AtomicBool::new(false);
        assert!(
            copy_pdf(&source, dir.path(), "1.part", &flag)
                .unwrap()
                .created
        );
        assert!(
            !copy_pdf(&source, dir.path(), "2.part", &flag)
                .unwrap()
                .created
        );
        assert_eq!(fs::read_dir(dir.path().join("pdfs")).unwrap().count(), 1);
    }

    #[test]
    fn a_missing_source_or_a_cancel_leaves_nothing() {
        let dir = tempfile::tempdir().unwrap();
        let flag = AtomicBool::new(false);
        let missing = copy_pdf(&dir.path().join("gone.pdf"), dir.path(), "1.part", &flag);
        assert_eq!(missing.unwrap_err().code, "COPY_FAILED");

        let source = dir.path().join("a.pdf");
        fs::write(&source, SAMPLE).unwrap();
        flag.store(true, Ordering::SeqCst);
        assert_eq!(
            copy_pdf(&source, dir.path(), "2.part", &flag)
                .unwrap_err()
                .code,
            "CANCELLED"
        );
        assert_eq!(fs::read_dir(dir.path().join("pdfs")).unwrap().count(), 0);
    }

    /// A disk that fills up after a few bytes.
    struct FullDisk(usize);
    impl Write for FullDisk {
        fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
            if self.0 < bytes.len() {
                return Err(io::Error::from_raw_os_error(112));
            }
            self.0 -= bytes.len();
            Ok(bytes.len())
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    #[test]
    fn a_full_disk_stops_the_copy_with_no_space() {
        let flag = AtomicBool::new(false);
        let error = copy_hashing(&mut &SAMPLE[..], &mut FullDisk(4), &flag).unwrap_err();
        assert_eq!(io_failure(error, "COPY_FAILED").code, "NO_SPACE");
        let mut copy = Vec::new();
        assert_eq!(
            copy_hashing(&mut &SAMPLE[..], &mut copy, &flag).unwrap(),
            hash(SAMPLE)
        );
        assert_eq!(copy, SAMPLE);
    }

    #[test]
    fn only_pdf_files_count_as_dropped_pdfs() {
        let dir = tempfile::tempdir().unwrap();
        let pdf = dir.path().join("Livro.PDF");
        let text = dir.path().join("notas.txt");
        let folder = dir.path().join("pasta.pdf");
        fs::write(&pdf, SAMPLE).unwrap();
        fs::write(&text, b"text").unwrap();
        fs::create_dir_all(&folder).unwrap();

        let (pdfs, others) = split_dragged(&[pdf.clone(), text, folder]);
        assert_eq!(pdfs, vec![pdf]);
        assert_eq!(others, 2);
    }

    #[test]
    fn dropped_pdfs_join_the_queue_once() {
        let importer = Importer::default();
        *importer.dropped.lock().unwrap() = vec![PathBuf::from("a.pdf"), PathBuf::from("b.pdf")];
        let taken = std::mem::take(&mut *importer.dropped.lock().unwrap());
        assert_eq!(importer.enqueue(taken), 2);
        assert!(importer.dropped.lock().unwrap().is_empty());
    }
}
