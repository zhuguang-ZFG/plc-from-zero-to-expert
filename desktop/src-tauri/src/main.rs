#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#![deny(unsafe_code)]

mod files;
use plc_lesson_core::session::Session;
use std::sync::{Arc, Mutex};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

type SharedSession = Arc<Mutex<Session>>;

#[tauri::command]
async fn plc_dispatch(
    session: tauri::State<'_, SharedSession>,
    operation: u32,
    payload: String,
) -> Result<String, String> {
    let session = Arc::clone(session.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let mut session = session.lock().map_err(|_| "仿真会话不可用，请重启应用")?;
        if payload.len() > 262_144 && operation != 0 {
            return Err("命令不能超过 256 KiB".into());
        }
        Ok(session.dispatch(operation, &payload))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn open_project(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let selected = app
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("打开 PLC Studio 工程")
            .add_filter("PLC Studio 工程", &["json"])
            .blocking_pick_file();
        selected
            .map(|selected| {
                let path = selected.into_path().map_err(|e| e.to_string())?;
                files::read_project(&path)
            })
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn save_document(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    name: String,
    contents: String,
) -> Result<Option<String>, String> {
    let extension = files::export_extension(&name)?.to_owned();
    if contents.len() > files::MAX_EXPORT {
        return Err("导出内容不能超过 16 MiB".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let selected = app
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("保存 PLC Studio 文件")
            .set_file_name(&name)
            .add_filter("PLC Studio 文件", &[extension.as_str()])
            .blocking_save_file();
        selected
            .map(|selected| {
                let path = selected.into_path().map_err(|e| e.to_string())?;
                files::write_document(&path, &contents)?;
                Ok(path.display().to_string())
            })
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let parsed = tauri::Url::parse(&url).map_err(|e| e.to_string())?;
    if !matches!(parsed.scheme(), "https" | "http") || parsed.host_str().is_none() {
        return Err("仅支持打开 HTTP/HTTPS 链接".into());
    }
    app.opener()
        .open_url(parsed.as_str(), None::<&str>)
        .map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(SharedSession::default())
        .invoke_handler(tauri::generate_handler![
            plc_dispatch,
            open_project,
            save_document,
            open_external
        ])
        .run(tauri::generate_context!())
        .expect("PLC Studio 无法启动");
}
