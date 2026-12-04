import { validateEmail, validatePassword, sanitizeToken, validateRole, validateUrl } from '../src/utils/Validation';

describe('Validation', () => {
  describe('validateEmail', () => {
    it('accepts valid emails', () => {
      expect(validateEmail('user@example.com')).toBe(true);
      expect(validateEmail('admin@test.org')).toBe(true);
    });
    it('rejects invalid emails', () => {
      expect(validateEmail('notanemail')).toBe(false);
      expect(validateEmail('@no-local.com')).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('accepts passwords >= 8 chars', () => {
      expect(validatePassword('password123')).toBe(true);
    });
    it('rejects passwords < 8 chars', () => {
      expect(validatePassword('short')).toBe(false);
    });
  });

  describe('sanitizeToken', () => {
    it('returns empty string for tokens with invalid chars', () => {
      expect(sanitizeToken('bad token!')).toBe('');
    });
    it('returns token for valid base64-like strings', () => {
      expect(sanitizeToken('abc123XYZ==')).toBe('abc123XYZ==');
    });
  });

  describe('validateRole', () => {
    it('accepts allowed roles', () => {
      expect(validateRole('admin')).toBe(true);
      expect(validateRole('viewer')).toBe(true);
    });
    it('rejects unknown roles', () => {
      expect(validateRole('superuser')).toBe(false);
    });
  });
});
