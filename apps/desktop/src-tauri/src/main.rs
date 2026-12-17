// Hide the extra console window in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod probe;

use tauri::webview::PageLoadEvent;

fn main() {
    let probe_output = probe::output_from_args(std::env::args());
    let probing = probe_output.is_some();
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![probe::probe_report])
        .on_page_load(move |webview, payload| {
            if probing && payload.event() == PageLoadEvent::Finished {
                let _ = webview.eval(probe::PAGE_SCRIPT);
            }
        })
        .setup(move |app| {
            if let Some(path) = probe_output.clone() {
                probe::arm(app, path)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the PagePace shell");
}
