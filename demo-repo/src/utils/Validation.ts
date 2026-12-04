const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_RE = /^[A-Za-z0-9\-._~+/]+=*$/;
const ALLOWED_ROLES = ['admin', 'editor', 'viewer', 'guest'];

export function validateEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function validatePassword(password: string): boolean {
  return password.length >= 8;
}

export function sanitizeToken(token: string): string {
  if (!TOKEN_RE.test(token)) return '';
  return token.trim();
}

export function validateRole(role: string): boolean {
  return ALLOWED_ROLES.includes(role);
}

export function validateUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
