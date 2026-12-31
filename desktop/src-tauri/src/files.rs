use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

pub const MAX_PROJECT: u64 = 1_048_576;
pub const MAX_EXPORT: usize = 16_777_216;

pub fn export_extension(name: &str) -> Result<&'static str, String> {
    match name {
        "plc-studio.json"
        | "plc-experiment.json"
        | "plc-progress.json"
        | "plc-motion-best.json" => Ok("json"),
        "plc-trace.csv" => Ok("csv"),
        _ => Err("不支持的导出文件类型".into()),
    }
}

pub fn read_project(path: &Path) -> Result<String, String> {
    let file = File::open(path).map_err(|e| format!("无法打开工程：{e}"))?;
    let mut text = String::new();
    file.take(MAX_PROJECT + 1)
        .read_to_string(&mut text)
        .map_err(|e| format!("工程需要 UTF-8 文本：{e}"))?;
    if text.len() as u64 > MAX_PROJECT {
        return Err("工程文件不能超过 1 MiB".into());
    }
    Ok(text)
}

// Write beside the selected file, then replace it only after all bytes are synced.
pub fn write_document(path: &Path, contents: &str) -> Result<(), String> {
    if contents.len() > MAX_EXPORT {
        return Err("导出内容不能超过 16 MiB".into());
    }
    let parent = path.parent().ok_or("保存路径无效")?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_nanos();
    let temporary = parent.join(format!(".plc-studio-{}-{nonce}.tmp", std::process::id()));
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temporary)
        .map_err(|e| format!("无法创建临时文件：{e}"))?;
    let result = (|| {
        file.write_all(contents.as_bytes())?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temporary, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result.map_err(|e: std::io::Error| format!("保存失败，原文件未替换：{e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exports_replace_complete_files_and_reject_invalid_inputs() {
        let folder = std::env::temp_dir().join(format!("plc-desktop-test-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let path = folder.join("工程.json");
        write_document(&path, "旧工程").unwrap();
        write_document(&path, "{\"name\":\"梯形图\"}").unwrap();
        assert_eq!(read_project(&path).unwrap(), "{\"name\":\"梯形图\"}");
        assert!(export_extension("../outside.json").is_err());
        assert_eq!(export_extension("plc-progress.json").unwrap(), "json");
        assert_eq!(export_extension("plc-motion-best.json").unwrap(), "json");
        fs::write(&path, vec![b' '; MAX_PROJECT as usize + 1]).unwrap();
        assert!(read_project(&path).is_err());
        fs::write(&path, [255]).unwrap();
        assert!(read_project(&path).is_err());
        assert!(write_document(&folder, "cannot replace a directory").is_err());
        assert_eq!(fs::read_dir(&folder).unwrap().count(), 1);
        fs::remove_file(path).unwrap();
        fs::remove_dir(folder).unwrap();
    }
}
