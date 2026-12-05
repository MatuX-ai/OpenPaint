//! API Key 安全存储。
//!
//! 使用操作系统凭据管理器（Windows 凭据管理器 / macOS Keychain /
//! Linux Secret Service）保存 LLM API Key，不再明文写入 config.yaml，
//! 也不会通过 Tauri IPC 回传前端。

use keyring::Entry;

const SERVICE: &str = "openpaint";
const USER: &str = "llm-api-key";

fn entry() -> Result<Entry, String> {
    Entry::new(SERVICE, USER).map_err(|e| format!("keyring entry: {}", e))
}

/// 读取已保存的 API Key；不存在或不可用返回 None。
pub fn get_api_key() -> Option<String> {
    let entry = entry().ok()?;
    match entry.get_password() {
        Ok(key) if !key.trim().is_empty() => Some(key),
        _ => None,
    }
}

/// 写入 API Key；空字符串等价于删除。
pub fn set_api_key(api_key: &str) -> Result<(), String> {
    let api_key = api_key.trim();
    if api_key.is_empty() {
        return delete_api_key();
    }
    let entry = entry()?;
    entry
        .set_password(api_key)
        .map_err(|e| format!("keyring write: {}", e))
}

/// 删除已保存的 API Key；不存在视为成功。
pub fn delete_api_key() -> Result<(), String> {
    let entry = match entry() {
        Ok(entry) => entry,
        Err(_) => return Ok(()),
    };
    match entry.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("keyring delete: {}", e)),
    }
}
