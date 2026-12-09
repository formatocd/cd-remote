use russh::client::{Handle, Handler};
use russh::keys::agent::client::AgentClient;
use russh::keys::Algorithm;
use tokio::io::{AsyncRead, AsyncWrite};

use crate::error::{AppError, AppResult};

async fn try_agent_identities<H, S>(
    handle: &mut Handle<H>,
    username: &str,
    agent: &mut AgentClient<S>,
) -> AppResult<bool>
where
    H: Handler,
    S: AsyncRead + AsyncWrite + Unpin + Send + 'static,
{
    let identities = agent
        .request_identities()
        .await
        .map_err(|e| AppError::AuthFailed(format!("Failed to list keys from SSH agent: {e}")))?;

    if identities.is_empty() {
        return Ok(false);
    }

    let rsa_hash = handle
        .best_supported_rsa_hash()
        .await
        .ok()
        .flatten()
        .flatten();

    for identity in identities {
        let key = identity.public_key().into_owned();
        let hash_alg = match key.algorithm() {
            Algorithm::Rsa { .. } => rsa_hash,
            _ => None,
        };
        if let Ok(res) = handle
            .authenticate_publickey_with(username, key, hash_alg, agent)
            .await
        {
            if res.success() {
                return Ok(true);
            }
        }
    }

    Ok(false)
}

/// Authenticates an SSH `Handle` using the OS SSH agent:
/// - Linux/macOS: `SSH_AUTH_SOCK` via `AgentClient::connect_env()`.
/// - Windows: OpenSSH Agent named pipe (`\\.\pipe\openssh-ssh-agent`), falling back to Pageant.
pub async fn authenticate_with_ssh_agent<H: Handler>(
    handle: &mut Handle<H>,
    username: &str,
) -> AppResult<()> {
    #[cfg(unix)]
    {
        let mut agent = AgentClient::connect_env().await.map_err(|e| {
            AppError::AuthFailed(format!(
                "Could not connect to system SSH agent (SSH_AUTH_SOCK): {e}"
            ))
        })?;
        if try_agent_identities(handle, username, &mut agent).await? {
            return Ok(());
        }
        return Err(AppError::AuthFailed(
            "No identity in the system SSH agent was accepted by the server".into(),
        ));
    }

    #[cfg(windows)]
    {
        let mut any_connected = false;
        let mut last_err: Option<String> = None;

        match AgentClient::connect_named_pipe(r"\\.\pipe\openssh-ssh-agent").await {
            Ok(mut agent) => {
                any_connected = true;
                match try_agent_identities(handle, username, &mut agent).await {
                    Ok(true) => return Ok(()),
                    Ok(false) => {}
                    Err(e) => last_err = Some(e.to_string()),
                }
            }
            Err(e) => {
                last_err = Some(format!("OpenSSH Agent pipe: {e}"));
            }
        }

        match AgentClient::connect_pageant().await {
            Ok(mut agent) => {
                any_connected = true;
                match try_agent_identities(handle, username, &mut agent).await {
                    Ok(true) => return Ok(()),
                    Ok(false) => {}
                    Err(e) => last_err = Some(e.to_string()),
                }
            }
            Err(e) => {
                if !any_connected {
                    last_err = Some(format!(
                        "{}; Pageant: {e}",
                        last_err.unwrap_or_else(|| "OpenSSH Agent unavailable".into())
                    ));
                }
            }
        }

        if any_connected {
            Err(AppError::AuthFailed(
                "No identity in the Windows SSH agent / Pageant was accepted by the server".into(),
            ))
        } else {
            Err(AppError::AuthFailed(format!(
                "Could not connect to Windows OpenSSH Agent or Pageant ({})",
                last_err.unwrap_or_else(|| "no agent running".into())
            )))
        }
    }

    #[cfg(not(any(unix, windows)))]
    {
        let _ = (handle, username);
        Err(AppError::AuthFailed(
            "SSH Agent authentication is not supported on this platform".into(),
        ))
    }
}
