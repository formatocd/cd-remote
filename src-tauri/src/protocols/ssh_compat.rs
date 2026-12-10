//! Compatibility settings shared by the SSH terminal and SFTP clients.

use russh::client::{AuthResult, Handle, Handler, KeyboardInteractiveAuthResponse};
use russh::{kex, mac, Preferred};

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
) -> Result<Result<(), String>, russh::Error> {
    let mut response = session
        .authenticate_keyboard_interactive_start(username, None::<String>)
        .await?;
    let mut password_sent = false;
    // Bounded so a misbehaving server cannot keep us looping.
    for _ in 0..5 {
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
            KeyboardInteractiveAuthResponse::InfoRequest { prompts, .. } => {
                // Only a single hidden prompt is treated as the password. Anything
                // else (OTP, password change) is not answered with it.
                let answers = match prompts.as_slice() {
                    [] => Vec::new(),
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
