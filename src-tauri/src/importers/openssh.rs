use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::{
    AuthType, ExternalImportPreview, ExternalImportSource, ExternalPreviewSession, ImportAction,
    Protocol,
};

#[derive(Debug, Default, Clone)]
struct SshHostBlock {
    aliases: Vec<String>,
    hostname: Option<String>,
    port: Option<u16>,
    user: Option<String>,
    identity_file: Option<String>,
    forward_agent: bool,
}

fn split_ssh_directive(line: &str) -> Option<(String, String)> {
    // Strip inline comments outside quotes
    let mut cleaned = String::new();
    let mut in_quotes = false;
    for ch in line.chars() {
        if ch == '"' {
            in_quotes = !in_quotes;
        } else if ch == '#' && !in_quotes {
            break;
        }
        cleaned.push(ch);
    }
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        return None;
    }

    // OpenSSH supports both `Key Value` and `Key=Value`
    let mut split_idx = None;
    for (i, ch) in trimmed.char_indices() {
        if ch.is_whitespace() || ch == '=' {
            split_idx = Some(i);
            break;
        }
    }
    let idx = split_idx?;
    let key = trimmed[..idx].trim().to_lowercase();
    let val = trimmed[idx..]
        .trim_start_matches(|c: char| c.is_whitespace() || c == '=')
        .trim()
        .trim_matches('"')
        .to_string();
    if key.is_empty() || val.is_empty() {
        return None;
    }
    Some((key, val))
}

fn is_concrete_alias(alias: &str) -> bool {
    !alias.is_empty()
        && !alias.contains('*')
        && !alias.contains('?')
        && !alias.starts_with('!')
}

pub fn parse_openssh_config(content: &str) -> AppResult<ExternalImportPreview> {
    let text = content.trim_start_matches('\u{feff}');
    let mut blocks: Vec<SshHostBlock> = Vec::new();
    let mut current: Option<SshHostBlock> = None;
    let mut global_defaults = SshHostBlock::default();
    let mut in_wildcard_defaults = false;

    for raw_line in text.lines() {
        let Some((key, val)) = split_ssh_directive(raw_line) else {
            continue;
        };

        if key == "host" {
            if let Some(block) = current.take() {
                blocks.push(block);
            }
            let patterns: Vec<String> = val
                .split_whitespace()
                .map(|s| s.trim_matches('"').to_string())
                .filter(|s| !s.is_empty())
                .collect();
            if patterns.iter().any(|p| p == "*") {
                in_wildcard_defaults = true;
                current = None;
            } else {
                in_wildcard_defaults = false;
                let concrete: Vec<String> = patterns
                    .into_iter()
                    .filter(|p| is_concrete_alias(p))
                    .collect();
                if !concrete.is_empty() {
                    current = Some(SshHostBlock {
                        aliases: concrete,
                        ..Default::default()
                    });
                }
            }
            continue;
        }

        let target = if let Some(ref mut blk) = current {
            blk
        } else if in_wildcard_defaults {
            &mut global_defaults
        } else {
            continue;
        };

        match key.as_str() {
            "hostname" => target.hostname = Some(val),
            "port" => target.port = val.parse::<u16>().ok(),
            "user" => target.user = Some(val),
            "identityfile" => {
                if target.identity_file.is_none() {
                    target.identity_file = Some(val);
                }
            }
            "forwardagent" => {
                target.forward_agent = val.eq_ignore_ascii_case("yes");
            }
            _ => {}
        }
    }
    if let Some(block) = current {
        blocks.push(block);
    }

    if blocks.is_empty() {
        return Err(AppError::Validation(
            "No concrete Host entries found in OpenSSH config".into(),
        ));
    }

    let mut sessions = Vec::new();
    let mut sort_order = 0i64;
    for blk in blocks {
        let host_override = blk.hostname.clone();
        let port = blk.port.or(global_defaults.port).unwrap_or(22);
        let user = blk
            .user
            .clone()
            .or_else(|| global_defaults.user.clone())
            .unwrap_or_default();
        let key_path = blk
            .identity_file
            .clone()
            .or_else(|| global_defaults.identity_file.clone());
        let auth_type = if key_path.is_some() {
            AuthType::SshKey
        } else if blk.forward_agent || global_defaults.forward_agent {
            AuthType::SshAgent
        } else {
            AuthType::Password
        };

        for alias in blk.aliases {
            let host = host_override.clone().unwrap_or_else(|| alias.clone());
            sessions.push(ExternalPreviewSession {
                id: Uuid::new_v4().to_string(),
                folder_id: None,
                folder_path: String::new(),
                name: alias,
                protocol: Protocol::Ssh,
                host,
                port,
                remote_initial_path: String::new(),
                local_initial_path: String::new(),
                passive_mode: true,
                accept_invalid_certs: false,
                sort_order,
                detected_username: user.clone(),
                detected_password: None,
                detected_auth_type: auth_type,
                detected_key_path: key_path.clone(),
                action: ImportAction::Import,
            });
            sort_order += 1;
        }
    }

    Ok(ExternalImportPreview {
        source: ExternalImportSource::Openssh,
        default_root_folder: ExternalImportSource::Openssh
            .default_root_folder()
            .to_string(),
        folders: Vec::new(),
        sessions,
        skipped: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_openssh_config_hosts_and_wildcards() {
        let cfg = r#"
# Global defaults
Host *
    User defaultuser
    ForwardAgent yes

Host prod-web
    HostName 192.168.10.5
    Port 2222
    User deploy
    IdentityFile ~/.ssh/id_ed25519

Host staging-1 staging-2
    HostName=staging.example.com
"#;
        let preview = parse_openssh_config(cfg).unwrap();
        assert_eq!(preview.source, ExternalImportSource::Openssh);
        assert_eq!(preview.sessions.len(), 3);

        let prod = &preview.sessions[0];
        assert_eq!(prod.name, "prod-web");
        assert_eq!(prod.host, "192.168.10.5");
        assert_eq!(prod.port, 2222);
        assert_eq!(prod.detected_username, "deploy");
        assert_eq!(prod.detected_auth_type, AuthType::SshKey);
        assert_eq!(prod.detected_key_path.as_deref(), Some("~/.ssh/id_ed25519"));

        let stg = &preview.sessions[1];
        assert_eq!(stg.name, "staging-1");
        assert_eq!(stg.host, "staging.example.com");
        assert_eq!(stg.detected_username, "defaultuser");
        assert_eq!(stg.detected_auth_type, AuthType::SshAgent);
    }
}
