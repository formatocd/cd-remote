//! Compatibility settings shared by the SSH terminal and SFTP clients.

use russh::client::{AuthResult, Handle, Handler, KeyboardInteractiveAuthResponse};
use russh::{kex, mac, Preferred};
use std::collections::HashMap;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::oneshot;

use crate::db;
use crate::error::AppResult;
use crate::state::AppState;

/// Dialogs waiting for the user's answer, by request id.
static PENDING: LazyLock<Mutex<HashMap<String, oneshot::Sender<bool>>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));
/// One dialog at a time, so a second connection reuses the first one's answer.
static ASKING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

/// Where a login notice comes from, needed to show it and remember the answer.
pub struct LoginContext<'a> {
    pub app: &'a AppHandle,
    pub host: &'a str,
    pub port: u16,
    /// Authentication banner sent by the server, filled in by the SSH handler.
    pub banner: &'a Arc<Mutex<String>>,
}

#[derive(Clone, serde::Serialize)]
struct DisclaimerEvent {
    request_id: String,
    host: String,
    port: u16,
    text: String,
    changed: bool,
}

/// Delivers the user's answer from the UI to the waiting connection.
pub fn answer_disclaimer(request_id: &str, accept: bool) {
    let sender = PENDING.lock().ok().and_then(|mut p| p.remove(request_id));
    if let Some(sender) = sender {
        let _ = sender.send(accept);
    }
}

fn is_disclaimer_question(prompt: &str) -> bool {
    let lower = prompt.to_lowercase();
    lower.contains("accept") && lower.contains("(yes/no)")
}

/// Returns true if the notice was already accepted for this server with the same
/// text, or if the user accepts it now.
async fn confirm_disclaimer(ctx: &LoginContext<'_>, text: String) -> AppResult<bool> {
    let _one_at_a_time = ASKING.lock().await;
    let key = format!(
        "ssh_disclaimer:{}:{}",
        ctx.host.trim().to_ascii_lowercase(),
        ctx.port
    );
    let remembered = {
        let state = ctx.app.state::<AppState>();
        let conn = state.db_lock()?;
        db::get_config_value(&conn, &key)?
    };
    if remembered.as_deref() == Some(text.as_str()) {
        return Ok(true);
    }

    let request_id = uuid::Uuid::new_v4().to_string();
    let (tx, rx) = oneshot::channel();
    if let Ok(mut pending) = PENDING.lock() {
        pending.insert(request_id.clone(), tx);
    }
    let event = DisclaimerEvent {
        request_id: request_id.clone(),
        host: ctx.host.to_string(),
        port: ctx.port,
        text: text.clone(),
        changed: remembered.is_some(),
    };
    if ctx.app.emit("ssh-disclaimer", event).is_err() {
        answer_disclaimer(&request_id, false);
    }
    let accepted = matches!(
        tokio::time::timeout(Duration::from_secs(120), rx).await,
        Ok(Ok(true))
    );
    answer_disclaimer(&request_id, false); // drops the entry after a timeout

    if accepted {
        let state = ctx.app.state::<AppState>();
        let conn = state.db_lock()?;
        db::set_config_value(&conn, &key, &text)?;
    }
    Ok(accepted)
}

/// russh defaults plus algorithms required by older appliances (e.g. F5).
/// Extras are appended last, so modern servers keep negotiating the stronger ones.
pub fn preferred_algorithms() -> Preferred {
    let mut preferred = Preferred::default();

    let mut kex_list = preferred.kex.to_vec();
    for name in [
        kex::ECDH_SHA2_NISTP256,
        kex::ECDH_SHA2_NISTP384,
        kex::ECDH_SHA2_NISTP521,
    ] {
        if !kex_list.contains(&name) {
            kex_list.push(name);
        }
    }
    preferred.kex = kex_list.into();

    let mut mac_list = preferred.mac.to_vec();
    if !mac_list.contains(&mac::HMAC_SHA1) {
        mac_list.push(mac::HMAC_SHA1);
    }
    preferred.mac = mac_list.into();

    preferred
}

/// Authenticates with a password. Like OpenSSH, `keyboard-interactive` is tried
/// first (some firewalls only accept that one); the plain `password` method is used
/// when the server refuses `keyboard-interactive` without asking for anything.
///
/// The inner `Err` describes why the server rejected the login (never the password).
pub async fn authenticate_password<H: Handler>(
    session: &mut Handle<H>,
    username: &str,
    password: &str,
    ctx: &LoginContext<'_>,
) -> Result<Result<(), String>, russh::Error> {
    let mut response = session
        .authenticate_keyboard_interactive_start(username, None::<String>)
        .await?;
    let mut password_sent = false;
    // Bounded so a misbehaving server cannot keep us looping.
    for _ in 0..8 {
        match response {
            KeyboardInteractiveAuthResponse::Success => return Ok(Ok(())),
            KeyboardInteractiveAuthResponse::Failure { .. } => {
                // Do not send a rejected password twice: it could lock the account.
                if password_sent {
                    return Ok(Err("keyboard-interactive refused the password".into()));
                }
                return Ok(match session.authenticate_password(username, password).await? {
                    AuthResult::Success => Ok(()),
                    AuthResult::Failure {
                        remaining_methods,
                        partial_success,
                    } => Err(format!(
                        "password method refused; partial success: {partial_success}; \
                         server allows: {remaining_methods:?}"
                    )),
                });
            }
            KeyboardInteractiveAuthResponse::InfoRequest {
                name,
                instructions,
                prompts,
            } => {
                // Only a single hidden prompt is treated as the password. Anything
                // else (OTP, password change) is not answered with it.
                let answers = match prompts.as_slice() {
                    [] => Vec::new(),
                    [prompt] if is_disclaimer_question(&prompt.prompt) => {
                        let banner = ctx.banner.lock().map(|b| b.clone()).unwrap_or_default();
                        let text = [banner.as_str(), &name, &instructions, &prompt.prompt]
                            .iter()
                            .map(|part| part.trim())
                            .filter(|part| !part.is_empty())
                            .collect::<Vec<_>>()
                            .join("\n\n");
                        match confirm_disclaimer(ctx, text).await {
                            Ok(true) => vec!["yes".to_string()],
                            Ok(false) => return Ok(Err("login notice not accepted".into())),
                            Err(e) => return Ok(Err(format!("login notice: {e}"))),
                        }
                    }
                    [prompt] if !prompt.echo && !password_sent => {
                        password_sent = true;
                        vec![password.to_string()]
                    }
                    _ => {
                        // Debug formatting escapes control characters sent by the server.
                        let asked: Vec<_> = prompts.iter().map(|p| (&p.prompt, p.echo)).collect();
                        return Ok(Err(format!(
                            "unsupported keyboard-interactive prompts (text, echo): {asked:?}"
                        )));
                    }
                };
                response = session
                    .authenticate_keyboard_interactive_respond(answers)
                    .await?;
            }
        }
    }
    Ok(Err("too many keyboard-interactive rounds".into()))
}
