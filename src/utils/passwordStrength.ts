export type PasswordStrengthLevel = "weak" | "fair" | "good" | "strong";

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  level: PasswordStrengthLevel;
}

const COMMON_WEAK_PATTERNS = new Set([
  "password",
  "1234",
  "12345",
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty",
  "qwerty123",
  "admin",
  "letmein",
  "welcome",
  "iloveyou",
  "abc123",
]);

function hasOnlyRepeatedChars(password: string): boolean {
  if (password.length === 0) return false;
  const first = password[0];
  for (let i = 1; i < password.length; i += 1) {
    if (password[i] !== first) return false;
  }
  return true;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (password.length === 0) {
    return { score: 0, level: "weak" };
  }

  if (password.length < 4) {
    return { score: 1, level: "weak" };
  }

  const lower = password.toLowerCase();
  if (COMMON_WEAK_PATTERNS.has(lower) || hasOnlyRepeatedChars(password)) {
    return { score: 1, level: "weak" };
  }

  let points = 0;

  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (password.length >= 16) points += 1;

  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[0-9]/.test(password)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(password)) classes += 1;

  if (classes >= 2) points += 1;
  if (classes >= 3) points += 1;

  if (points <= 1) return { score: 1, level: "weak" };
  if (points === 2) return { score: 2, level: "fair" };
  if (points === 3) return { score: 3, level: "good" };
  return { score: 4, level: "strong" };
}
