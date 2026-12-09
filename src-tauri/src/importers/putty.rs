use std::collections::HashMap;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::{
    AuthType, ExternalImportPreview, ExternalImportSkipped, ExternalImportSource,
    ExternalPreviewSession, ImportAction, Protocol,
};

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn unescape_reg_string(raw: &str) -> String {
    let trimmed = raw.trim();
    let inner = if trimmed.starts_with('"') && trimmed.ends_with('"') && trimmed.len() >= 2 {
        &trimmed[1..trimmed.len() - 1]
    } else {
        trimmed
    };
    let mut out = String::with_capacity(inner.len());
    let mut chars = inner.chars();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            if let Some(next) = chars.next() {
                out.push(next);
            }
        } else {
            out.push(ch);
        }
    }
    out
}

pub fn parse_putty_reg(content: &str) -> AppResult<ExternalImportPreview> {
    let text = content.trim_start_matches('\u{feff}');
    let mut sections: Vec<(String, HashMap<String, String>)> = Vec::new();
    let mut current: Option<(String, HashMap<String, String>)> = None;

    for raw_line in text.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with(';') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            if let Some(sec) = current.take() {
                sections.push(sec);
            }
            let header = &line[1..line.len() - 1];
            let lower = header.to_ascii_lowercase();
            if let Some(pos) = lower.find("\\putty\\sessions\\") {
                if let Some(session_raw) = header.get(pos + "\\putty\\sessions\\".len()..) {
                    if !session_raw.is_empty() && !session_raw.contains('\\') {
                        current = Some((session_raw.to_string(), HashMap::new()));
                    }
                }
            }
            continue;
        }

        if let Some((_, ref mut map)) = current {
            if let Some((raw_k, raw_v)) = line.split_once('=') {
                let key = unescape_reg_string(raw_k).to_lowercase();
                map.insert(key, raw_v.trim().to_string());
            }
        }
    }
    if let Some(sec) = current {
        sections.push(sec);
    }

    if sections.is_empty() {
        return Err(AppError::Validation(
            "No PuTTY session registry keys found in .reg file".into(),
        ));
    }

    let mut sessions = Vec::new();
    let mut skipped = Vec::new();

    for (idx, (raw_name, props)) in sections.into_iter().enumerate() {
        let name = percent_decode(&raw_name);
        if name.eq_ignore_ascii_case("Default Settings") {
            continue;
        }

        let proto_raw = props
            .get("protocol")
            .map(|v| unescape_reg_string(v).to_lowercase())
            .unwrap_or_else(|| "ssh".to_string());

        if proto_raw != "ssh" {
            skipped.push(ExternalImportSkipped {
                name,
                original_type: format!("PuTTY ({})", proto_raw.to_uppercase()),
                reason: "Unsupported protocol".into(),
            });
            continue;
        }

        let raw_host = props
            .get("hostname")
            .map(|v| unescape_reg_string(v).trim().to_string())
            .unwrap_or_default();
        if raw_host.is_empty() {
            continue;
        }

        let mut username = props
            .get("username")
            .map(|v| unescape_reg_string(v).trim().to_string())
            .unwrap_or_default();
        let host = if let Some((u, h)) = raw_host.split_once('@') {
            if username.is_empty() {
                username = u.trim().to_string();
            }
            h.trim().to_string()
        } else {
            raw_host
        };

        let port = props
            .get("portnumber")
            .and_then(|v| v.strip_prefix("dword:"))
            .and_then(|hex| u32::from_str_radix(hex.trim(), 16).ok())
            .and_then(|p| u16::try_from(p).ok())
            .filter(|&p| p > 0)
            .unwrap_or(22);

        let key_path = props
            .get("publickeyfile")
            .map(|v| unescape_reg_string(v).trim().to_string())
            .filter(|k| !k.is_empty());

        let agent_fwd = props
            .get("agentfwd")
            .and_then(|v| v.strip_prefix("dword:"))
            .and_then(|hex| u32::from_str_radix(hex.trim(), 16).ok())
            .unwrap_or(0)
            != 0;

        let auth_type = if key_path.is_some() {
            AuthType::SshKey
        } else if agent_fwd {
            AuthType::SshAgent
        } else {
            AuthType::Password
        };

        sessions.push(ExternalPreviewSession {
            id: Uuid::new_v4().to_string(),
            folder_id: None,
            folder_path: String::new(),
            name,
            protocol: Protocol::Ssh,
            host,
            port,
            remote_initial_path: String::new(),
            local_initial_path: String::new(),
            passive_mode: true,
            accept_invalid_certs: false,
            sort_order: idx as i64,
            detected_username: username,
            detected_password: None,
            detected_auth_type: auth_type,
            detected_key_path: key_path,
            action: ImportAction::Import,
        });
    }

    Ok(ExternalImportPreview {
        source: ExternalImportSource::Putty,
        default_root_folder: ExternalImportSource::Putty
            .default_root_folder()
            .to_string(),
        folders: Vec::new(),
        sessions,
        skipped,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_putty_reg_sessions_and_skips_non_ssh() {
        let reg = r#"Windows Registry Editor Version 5.00

[HKEY_CURRENT_USER\Software\SimonTatham\PuTTY\Sessions\Default%20Settings]
"HostName"=""

[HKEY_CURRENT_USER\Software\SimonTatham\PuTTY\Sessions\Prod%20Bastion]
"Protocol"="ssh"
"HostName"="admin@bastion.example.com"
"PortNumber"=dword:000008ae
"PublicKeyFile"="C:\\Users\\Carlos\\.ssh\\bastion.ppk"

[HKEY_CURRENT_USER\Software\SimonTatham\PuTTY\Sessions\Router%20Console]
"Protocol"="serial"
"SerialLine"="COM3"
"#;
        let preview = parse_putty_reg(reg).unwrap();
        assert_eq!(preview.source, ExternalImportSource::Putty);
        assert_eq!(preview.sessions.len(), 1);
        assert_eq!(preview.skipped.len(), 1);

        let s = &preview.sessions[0];
        assert_eq!(s.name, "Prod Bastion");
        assert_eq!(s.host, "bastion.example.com");
        assert_eq!(s.detected_username, "admin");
        assert_eq!(s.port, 2222);
        assert_eq!(s.detected_auth_type, AuthType::SshKey);
        assert_eq!(
            s.detected_key_path.as_deref(),
            Some("C:\\Users\\Carlos\\.ssh\\bastion.ppk")
        );
    }
}
