use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use argon2::Argon2;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rand::{rngs::OsRng, RngCore};
use std::fs;
use std::path::Path;
use zeroize::{Zeroize, ZeroizeOnDrop};

use crate::error::{AppError, AppResult};

const VERIFICATION_SENTINEL: &[u8] = b"CD_CONNECTOR_VAULT_V1_OK";
const LEGACY_KEY_FILE_NAME: &str = "vault.key";
const KEYS_SUBDIR: &str = "keys";
/// Unambiguous 32-character Base32 alphabet (excludes 0/O and 1/I).
const RECOVERY_ALPHABET: &[u8; 32] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

#[derive(Clone, Zeroize, ZeroizeOnDrop)]
pub struct MasterKey(pub [u8; 32]);

impl MasterKey {
    pub fn random() -> Self {
        let mut bytes = [0u8; 32];
        OsRng.fill_bytes(&mut bytes);
        Self(bytes)
    }

    pub fn from_bytes(bytes: [u8; 32]) -> Self {
        Self(bytes)
    }
}

pub fn generate_salt() -> [u8; 16] {
    let mut salt = [0u8; 16];
    OsRng.fill_bytes(&mut salt);
    salt
}

pub fn derive_key(password: &str, salt: &[u8]) -> AppResult<MasterKey> {
    let mut key = [0u8; 32];
    Argon2::default()
        .hash_password_into(password.as_bytes(), salt, &mut key)
        .map_err(|e| AppError::Crypto(format!("Argon2id derivation failed: {e}")))?;
    Ok(MasterKey::from_bytes(key))
}

pub fn encrypt(key: &MasterKey, plaintext: &[u8]) -> AppResult<(Vec<u8>, Vec<u8>)> {
    let cipher = Aes256Gcm::new_from_slice(&key.0)
        .map_err(|e| AppError::Crypto(format!("Cipher init failed: {e}")))?;
    let mut nonce_bytes = [0u8; 12];
    OsRng.fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(nonce, plaintext)
        .map_err(|e| AppError::Crypto(format!("AES-256-GCM encryption failed: {e}")))?;
    Ok((ciphertext, nonce_bytes.to_vec()))
}

pub fn decrypt(
    key: &MasterKey,
    ciphertext: &[u8],
    nonce_bytes: &[u8],
) -> AppResult<zeroize::Zeroizing<Vec<u8>>> {
    if nonce_bytes.len() != 12 {
        return Err(AppError::Crypto("Invalid nonce length".into()));
    }
    let cipher = Aes256Gcm::new_from_slice(&key.0)
        .map_err(|e| AppError::Crypto(format!("Cipher init failed: {e}")))?;
    let nonce = Nonce::from_slice(nonce_bytes);
    let plain = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|_| AppError::InvalidPassword)?;
    Ok(zeroize::Zeroizing::new(plain))
}

pub fn create_verification_token(key: &MasterKey) -> AppResult<String> {
    let (ciphertext, nonce) = encrypt(key, VERIFICATION_SENTINEL)?;
    let mut combined = Vec::with_capacity(nonce.len() + ciphertext.len());
    combined.extend_from_slice(&nonce);
    combined.extend_from_slice(&ciphertext);
    Ok(B64.encode(combined))
}

pub fn verify_key(key: &MasterKey, token_b64: &str) -> AppResult<bool> {
    let combined = B64
        .decode(token_b64)
        .map_err(|e| AppError::Crypto(format!("Invalid verification token encoding: {e}")))?;
    if combined.len() <= 12 {
        return Ok(false);
    }
    let (nonce, ciphertext) = combined.split_at(12);
    match decrypt(key, ciphertext, nonce) {
        Ok(plaintext) => Ok(plaintext.as_slice() == VERIFICATION_SENTINEL),
        Err(AppError::InvalidPassword) => Ok(false),
        Err(e) => Err(e),
    }
}

/// Wraps a 32-byte DEK using a KEK via AES-256-GCM and encodes as `Base64(nonce[12] || ciphertext)`.
pub fn wrap_key(kek: &MasterKey, dek: &MasterKey) -> AppResult<String> {
    let (ciphertext, nonce) = encrypt(kek, &dek.0)?;
    let mut combined = Vec::with_capacity(nonce.len() + ciphertext.len());
    combined.extend_from_slice(&nonce);
    combined.extend_from_slice(&ciphertext);
    Ok(B64.encode(combined))
}

/// Unwraps a 32-byte DEK previously encoded by `wrap_key`.
pub fn unwrap_key(kek: &MasterKey, wrapped_b64: &str) -> AppResult<MasterKey> {
    let combined = B64
        .decode(wrapped_b64)
        .map_err(|e| AppError::Crypto(format!("Invalid wrapped key encoding: {e}")))?;
    if combined.len() <= 12 {
        return Err(AppError::InvalidPassword);
    }
    let (nonce, ciphertext) = combined.split_at(12);
    let plain = decrypt(kek, ciphertext, nonce)?;
    if plain.len() != 32 {
        return Err(AppError::Crypto("Invalid unwrapped key length".into()));
    }
    let mut bytes = [0u8; 32];
    bytes.copy_from_slice(&plain);
    Ok(MasterKey::from_bytes(bytes))
}

/// Generates a 160-bit recovery key formatted as 8 hyphen-separated groups of 4 characters
/// (`XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`) using an unambiguous 32-character alphabet.
pub fn generate_recovery_key() -> String {
    let mut raw = [0u8; 32];
    OsRng.fill_bytes(&mut raw);
    let mut out = String::with_capacity(39);
    for (idx, byte) in raw.iter().enumerate() {
        if idx > 0 && idx % 4 == 0 {
            out.push('-');
        }
        let ch = RECOVERY_ALPHABET[(byte & 0x1f) as usize] as char;
        out.push(ch);
    }
    out
}

/// Normalizes a user-supplied recovery key by removing whitespace/hyphens and uppercasing.
pub fn normalize_recovery_key(input: &str) -> String {
    input
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .map(|c| c.to_ascii_uppercase())
        .collect()
}

fn validate_vault_id(vault_id: &str) -> AppResult<()> {
    if vault_id.is_empty()
        || vault_id.len() > 64
        || !vault_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(AppError::Validation("Invalid vault identifier".into()));
    }
    Ok(())
}

fn read_key_file(key_path: &Path) -> AppResult<MasterKey> {
    let encoded = zeroize::Zeroizing::new(fs::read_to_string(key_path).map_err(|e| {
        AppError::Crypto(format!(
            "Could not read local transparent vault key: {e}"
        ))
    })?);
    let decoded = zeroize::Zeroizing::new(
        B64.decode(encoded.trim())
            .map_err(|e| AppError::Crypto(format!("Invalid local key encoding: {e}")))?,
    );
    if decoded.len() != 32 {
        return Err(AppError::Crypto("Invalid local key length".into()));
    }
    let mut bytes = [0u8; 32];
    bytes.copy_from_slice(&decoded);
    Ok(MasterKey::from_bytes(bytes))
}

pub fn save_transparent_key(
    app_data_dir: &Path,
    vault_id: &str,
    key: &MasterKey,
) -> AppResult<()> {
    validate_vault_id(vault_id)?;
    let keys_dir = app_data_dir.join(KEYS_SUBDIR);
    fs::create_dir_all(&keys_dir)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&keys_dir, fs::Permissions::from_mode(0o700));
    }
    let key_path = keys_dir.join(format!("{vault_id}.key"));
    let encoded = zeroize::Zeroizing::new(B64.encode(key.0));

    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
        let mut file = fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(&key_path)?;
        file.write_all(encoded.as_bytes())?;
        let _ = fs::set_permissions(&key_path, fs::Permissions::from_mode(0o600));
    }

    #[cfg(not(unix))]
    {
        fs::write(&key_path, encoded.as_bytes())?;
    }

    Ok(())
}

pub fn load_transparent_key(
    app_data_dir: &Path,
    vault_id: &str,
    allow_legacy: bool,
) -> AppResult<MasterKey> {
    validate_vault_id(vault_id)?;
    let per_vault_path = app_data_dir.join(KEYS_SUBDIR).join(format!("{vault_id}.key"));
    if per_vault_path.exists() {
        return read_key_file(&per_vault_path);
    }
    if allow_legacy {
        let legacy_path = app_data_dir.join(LEGACY_KEY_FILE_NAME);
        if legacy_path.exists() {
            return read_key_file(&legacy_path);
        }
    }
    Err(AppError::Crypto(
        "Local transparent key for this vault was not found on this device. Switch the vault to Master Password mode on the original device to open it elsewhere.".into(),
    ))
}

pub fn remove_transparent_key(
    app_data_dir: &Path,
    vault_id: &str,
    remove_legacy: bool,
) -> AppResult<()> {
    validate_vault_id(vault_id)?;
    let per_vault_path = app_data_dir.join(KEYS_SUBDIR).join(format!("{vault_id}.key"));
    if per_vault_path.exists() {
        fs::remove_file(per_vault_path)?;
    }
    if remove_legacy {
        let legacy_path = app_data_dir.join(LEGACY_KEY_FILE_NAME);
        if legacy_path.exists() {
            fs::remove_file(legacy_path)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encrypt_decrypt_roundtrip_and_wrong_key_fails() {
        let key = MasterKey::random();
        let other = MasterKey::random();
        let (ct, nonce) = encrypt(&key, b"top-secret-payload").unwrap();
        assert_eq!(decrypt(&key, &ct, &nonce).unwrap().as_slice(), b"top-secret-payload");
        assert!(matches!(decrypt(&other, &ct, &nonce), Err(AppError::InvalidPassword)));
        assert!(decrypt(&key, &ct, &[0u8; 4]).is_err());
    }

    #[test]
    fn verification_token_matches_only_origin_key() {
        let key = MasterKey::random();
        let other = MasterKey::random();
        let token = create_verification_token(&key).unwrap();
        assert!(verify_key(&key, &token).unwrap());
        assert!(!verify_key(&other, &token).unwrap());
    }

    #[test]
    fn transparent_key_is_isolated_per_vault_with_legacy_fallback() {
        let dir = std::env::temp_dir().join(format!(
            "cd-remote-crypto-test-{}",
            uuid::Uuid::new_v4()
        ));
        fs::create_dir_all(&dir).unwrap();

        let k1 = MasterKey::random();
        let k2 = MasterKey::random();
        save_transparent_key(&dir, "vault-1", &k1).unwrap();
        save_transparent_key(&dir, "vault-2", &k2).unwrap();

        assert_eq!(load_transparent_key(&dir, "vault-1", false).unwrap().0, k1.0);
        assert_eq!(load_transparent_key(&dir, "vault-2", false).unwrap().0, k2.0);
        assert!(save_transparent_key(&dir, "../escape", &k1).is_err());

        // Legacy fallback allowed only when `allow_legacy` is true
        let legacy_key = MasterKey::random();
        fs::write(dir.join(LEGACY_KEY_FILE_NAME), B64.encode(legacy_key.0)).unwrap();
        assert!(load_transparent_key(&dir, "legacy-vault", false).is_err());
        assert_eq!(
            load_transparent_key(&dir, "legacy-vault", true).unwrap().0,
            legacy_key.0
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn wrap_and_unwrap_key_roundtrip() {
        let kek = MasterKey::random();
        let wrong_kek = MasterKey::random();
        let dek = MasterKey::random();
        let wrapped = wrap_key(&kek, &dek).unwrap();
        assert_eq!(unwrap_key(&kek, &wrapped).unwrap().0, dek.0);
        assert!(matches!(
            unwrap_key(&wrong_kek, &wrapped),
            Err(AppError::InvalidPassword)
        ));
    }

    #[test]
    fn recovery_key_format_and_normalization() {
        let rk1 = generate_recovery_key();
        let rk2 = generate_recovery_key();
        assert_ne!(rk1, rk2);
        assert_eq!(rk1.len(), 39);
        let groups: Vec<&str> = rk1.split('-').collect();
        assert_eq!(groups.len(), 8);
        assert!(groups.iter().all(|g| g.len() == 4));
        let normalized = normalize_recovery_key(&format!("  {}  ", rk1.to_lowercase()));
        assert_eq!(normalized.len(), 32);
        assert!(normalized
            .bytes()
            .all(|b| RECOVERY_ALPHABET.contains(&b)));
    }
}
