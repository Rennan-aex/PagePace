//! Opening probe for M5-T01: `pagepace-desktop.exe --probe <report.json>` opens the
//! shell, waits for the reader page, writes what the shell saw and exits.
//! M5-T02: `--probe-data <folder>` puts the library in that folder (never the user's),
//! `--probe-import <file.pdf>` imports a PDF at start and `--probe-notes <n>` measures the
//! Notes search with n notes. M5-T03: `--probe-reader` opens both readers on the first book
//! as soon as it is imported and measures them (desktop-probe.ts). M5-T04: `--probe-backup
//! <folder>` writes a backup there and then changes the library; `--probe-restore <folder>`
//! restores that backup. Without `--probe` nothing here runs.

use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::{App, AppHandle, Manager, Runtime};

const TIMEOUT: Duration = Duration::from_secs(240);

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
    // M5-T02: what the desktop library saw (desktop-probe.ts), once it finished.
    library: await (async () => {
      for (let waited = 0; !window.__pagepaceProbe && waited < 30000; waited += 100) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return window.__pagepaceProbe ? await window.__pagepaceProbe.catch(String) : null;
    })(),
  };
  window.__TAURI_INTERNALS__.invoke("probe_report", { report });
}, 2000);
"#;

#[derive(Debug, Clone, PartialEq)]
pub struct ProbeOptions {
    pub output: PathBuf,
    pub data: Option<PathBuf>,
    pub import: Option<PathBuf>,
    pub notes: u32,
    pub reader: bool,
    /// M5-T04: write a backup in this folder, then change the library.
    pub backup: Option<PathBuf>,
    /// M5-T04: restore the backup in this folder.
    pub restore: Option<PathBuf>,
}

pub struct ProbeTarget(pub ProbeOptions);

/// With `--probe-data`, the page gets a WebView profile of its own in that folder (its
/// localStorage never mixes with the user's) and starts past the first use, without the
/// title dialog, so the import runs alone.
pub fn isolate<R: Runtime>(data: &std::path::Path) -> tauri::plugin::TauriPlugin<R> {
    // Read by WebView2 when the window's environment is created, after this.
    std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", data.join("webview"));
    tauri::plugin::Builder::new("pagepace-probe")
        .js_init_script(
            r#"localStorage.setItem("pagepace.onboarded", "true");
localStorage.setItem("pagepace.askTitle", "false");"#
                .to_string(),
        )
        .build()
}

fn value_after<'a>(args: &'a [String], flag: &str) -> Option<&'a String> {
    args.iter()
        .position(|arg| arg == flag)
        .and_then(|index| args.get(index + 1))
}

pub fn options_from_args(args: &[String]) -> Option<ProbeOptions> {
    Some(ProbeOptions {
        output: PathBuf::from(value_after(args, "--probe")?),
        data: value_after(args, "--probe-data").map(PathBuf::from),
        import: value_after(args, "--probe-import").map(PathBuf::from),
        notes: value_after(args, "--probe-notes")
            .and_then(|n| n.parse().ok())
            .unwrap_or(0),
        reader: args.iter().any(|arg| arg == "--probe-reader"),
        backup: value_after(args, "--probe-backup").map(PathBuf::from),
        restore: value_after(args, "--probe-restore").map(PathBuf::from),
    })
}

pub fn arm<R: Runtime>(app: &mut App<R>, options: ProbeOptions) -> tauri::Result<()> {
    let path = options.output.clone();
    app.manage(ProbeTarget(options));
    let handle = app.handle().clone();
    std::thread::spawn(move || {
        std::thread::sleep(TIMEOUT);
        write(
            &path,
            &shell_facts(&handle, json!({ "error": "page did not report" })),
        );
        handle.exit(2);
    });
    Ok(())
}

#[tauri::command]
pub fn probe_report<R: Runtime>(app: AppHandle<R>, report: Value) {
    let Some(target) = app.try_state::<ProbeTarget>() else {
        return;
    };
    write(&target.0.output, &shell_facts(&app, report));
    app.exit(0);
}

/// What the page should check in probe mode, or null in normal use.
#[tauri::command]
pub fn probe_active<R: Runtime>(app: AppHandle<R>) -> Value {
    match app.try_state::<ProbeTarget>() {
        Some(target) => json!({
            "importing": target.0.import.is_some(),
            "notes": target.0.notes,
            "reader": target.0.reader,
            "backup": target.0.backup.as_ref().map(|dir| dir.display().to_string()),
            "restore": target.0.restore.as_ref().map(|dir| dir.display().to_string()),
        }),
        None => Value::Null,
    }
}

fn shell_facts<R: Runtime>(app: &AppHandle<R>, page: Value) -> Value {
    let data_dir = app.path().app_data_dir().ok();
    json!({
        "shellVersion": app.package_info().version.to_string(),
        "webviewVersion": tauri::webview_version().ok(),
        "appDataDir": data_dir.as_ref().map(|dir| dir.display().to_string()),
        "appDataWritable": data_dir.map(|dir| data_round_trip(&dir)).unwrap_or(false),
        "libraryDir": app
            .try_state::<crate::library::DataRoot>()
            .map(|root| root.0.display().to_string()),
        "page": page,
    })
}

/// Local access: write, read back and remove a file in the app data folder.
fn data_round_trip(dir: &PathBuf) -> bool {
    let file = dir.join("probe.txt");
    fs::create_dir_all(dir).is_ok()
        && fs::write(&file, "pagepace").is_ok()
        && fs::read_to_string(&file)
            .map(|text| text == "pagepace")
            .unwrap_or(false)
        && fs::remove_file(&file).is_ok()
}

fn write(path: &PathBuf, value: &Value) {
    let text = serde_json::to_string_pretty(value).unwrap_or_default();
    let _ = fs::write(path, text);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn reads_the_probe_options() {
        let options = options_from_args(&args(&[
            "app",
            "--probe",
            "out.json",
            "--probe-data",
            "lib",
            "--probe-import",
            "a.pdf",
            "--probe-notes",
            "5000",
            "--probe-reader",
            "--probe-backup",
            "out",
            "--probe-restore",
            "out/copy",
        ]))
        .unwrap();
        assert_eq!(options.output, PathBuf::from("out.json"));
        assert_eq!(options.data, Some(PathBuf::from("lib")));
        assert_eq!(options.import, Some(PathBuf::from("a.pdf")));
        assert_eq!(options.notes, 5000);
        assert!(options.reader);
        assert_eq!(options.backup, Some(PathBuf::from("out")));
        assert_eq!(options.restore, Some(PathBuf::from("out/copy")));
        let plain = options_from_args(&args(&["app", "--probe", "out.json"])).unwrap();
        assert_eq!((plain.data, plain.import, plain.notes), (None, None, 0));
        assert!(!plain.reader);
        assert_eq!((plain.backup, plain.restore), (None, None));
    }

    #[test]
    fn stays_off_without_the_flag() {
        assert!(options_from_args(&args(&["app", "--probe-data", "lib"])).is_none());
    }
}
