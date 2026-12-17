//! Opening probe for M5-T01: `pagepace-desktop.exe --probe <report.json>` opens the
//! shell, waits for the reader page, writes what the shell saw and exits.
//! Without the flag nothing here runs.

use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::{App, AppHandle, Manager, Runtime};

const TIMEOUT: Duration = Duration::from_secs(45);

/// Collected in the page after it loads; `main` holds the reader once it booted.
pub const PAGE_SCRIPT: &str = r#"
setTimeout(async () => {
  // The CSP must stop any request that leaves the app: the shell works offline.
  const violations = [];
  document.addEventListener("securitypolicyviolation", (event) =>
    violations.push(event.effectiveDirective),
  );
  const fetchFailed = await fetch("https://example.com/", { cache: "no-store" }).then(
    () => false,
    () => true,
  );
  await new Promise((resolve) => setTimeout(resolve, 100));
  const remoteBlocked = fetchFailed && violations.includes("connect-src");
  const main = document.querySelector("main");
  const report = {
    userAgent: navigator.userAgent,
    language: navigator.language,
    origin: location.origin,
    title: document.title,
    mainChildren: main ? main.childElementCount : -1,
    visibleText: (main?.innerText ?? "").trim().slice(0, 160),
    themeClass: document.documentElement.className,
    localStorage: (() => {
      try {
        localStorage.setItem("pagepace.probe", "ok");
        const value = localStorage.getItem("pagepace.probe");
        localStorage.removeItem("pagepace.probe");
        return value === "ok";
      } catch {
        return false;
      }
    })(),
    wasm: typeof WebAssembly === "object",
    worker: typeof Worker === "function",
    remoteBlocked,
  };
  window.__TAURI_INTERNALS__.invoke("probe_report", { report });
}, 2000);
"#;

pub struct ProbeTarget(pub PathBuf);

pub fn output_from_args(args: impl Iterator<Item = String>) -> Option<PathBuf> {
    let args: Vec<String> = args.collect();
    args.iter()
        .position(|arg| arg == "--probe")
        .and_then(|index| args.get(index + 1))
        .map(PathBuf::from)
}

pub fn arm<R: Runtime>(app: &mut App<R>, path: PathBuf) -> tauri::Result<()> {
    app.manage(ProbeTarget(path.clone()));
    let handle = app.handle().clone();
    std::thread::spawn(move || {
        std::thread::sleep(TIMEOUT);
        write(&path, &shell_facts(&handle, json!({ "error": "page did not report" })));
        handle.exit(2);
    });
    Ok(())
}

#[tauri::command]
pub fn probe_report<R: Runtime>(app: AppHandle<R>, report: Value) {
    let Some(target) = app.try_state::<ProbeTarget>() else { return };
    write(&target.0, &shell_facts(&app, report));
    app.exit(0);
}

fn shell_facts<R: Runtime>(app: &AppHandle<R>, page: Value) -> Value {
    let data_dir = app.path().app_data_dir().ok();
    json!({
        "shellVersion": app.package_info().version.to_string(),
        "webviewVersion": tauri::webview_version().ok(),
        "appDataDir": data_dir.as_ref().map(|dir| dir.display().to_string()),
        "appDataWritable": data_dir.map(|dir| data_round_trip(&dir)).unwrap_or(false),
        "page": page,
    })
}

/// Local access: write, read back and remove a file in the app data folder.
fn data_round_trip(dir: &PathBuf) -> bool {
    let file = dir.join("probe.txt");
    fs::create_dir_all(dir).is_ok()
        && fs::write(&file, "pagepace").is_ok()
        && fs::read_to_string(&file).map(|text| text == "pagepace").unwrap_or(false)
        && fs::remove_file(&file).is_ok()
}

fn write(path: &PathBuf, value: &Value) {
    let text = serde_json::to_string_pretty(value).unwrap_or_default();
    let _ = fs::write(path, text);
}

#[cfg(test)]
mod tests {
    use super::output_from_args;

    #[test]
    fn reads_the_probe_path() {
        let args = ["app", "--probe", "out.json"].map(String::from).into_iter();
        assert_eq!(output_from_args(args).unwrap().to_str(), Some("out.json"));
    }

    #[test]
    fn stays_off_without_the_flag() {
        let args = ["app"].map(String::from).into_iter();
        assert!(output_from_args(args).is_none());
    }
}
