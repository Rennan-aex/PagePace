// Hide the extra console window in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backup;
mod import;
mod library;
mod probe;

use tauri::webview::PageLoadEvent;
use tauri::Manager;

/// M5D-T06 (TELAS-pc §6): F11 in the PDF reader. Returns whether the window is full screen.
#[tauri::command]
fn window_fullscreen(window: tauri::Window, on: bool) -> bool {
    let _ = window.set_fullscreen(on);
    window.is_fullscreen().unwrap_or(false)
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let probe_options = probe::options_from_args(&args);
    let probing = probe_options.is_some();
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    if let Some(data) = probe_options
        .as_ref()
        .and_then(|options| options.data.as_ref())
    {
        builder = builder.plugin(probe::isolate(data));
    }
    builder
        .manage(library::Database::default())
        .manage(import::Importer::default())
        .invoke_handler(tauri::generate_handler![
            probe::probe_report,
            probe::probe_active,
            library::library_data_dir,
            library::library_open,
            library::library_query,
            library::library_run,
            library::library_read_text,
            library::library_write_text,
            library::library_remove_file,
            library::library_file_size,
            import::import_pick,
            import::import_copy_next,
            import::import_finish,
            import::import_cancel,
            import::import_take_dropped,
            backup::backup_create,
            backup::backup_inspect,
            backup::backup_restore,
            window_fullscreen,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(drag) = event {
                import::drag_drop(window, drag);
            }
        })
        .on_page_load(move |webview, payload| {
            if probing && payload.event() == PageLoadEvent::Finished {
                let _ = webview.eval(probe::PAGE_SCRIPT);
            }
        })
        .setup(move |app| {
            // The probe works in a folder of its own and never touches the user's library.
            let root = match probe_options
                .as_ref()
                .and_then(|options| options.data.clone())
            {
                Some(data) => data,
                None => app.path().app_data_dir()?,
            };
            // The PDF of each book is read by the page (PDF.js) through the asset protocol.
            app.asset_protocol_scope()
                .allow_directory(root.join("pdfs"), true)?;
            app.manage(library::DataRoot(root));
            if let Some(options) = probe_options.clone() {
                if let Some(pdf) = options.import.clone() {
                    app.state::<import::Importer>().enqueue([pdf]);
                }
                probe::arm(app, options)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the PagePace shell");
}
