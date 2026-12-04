import { AuthService } from '../src/services/AuthService';

describe('AuthService', () => {
  let service: AuthService;
  beforeEach(() => { service = new AuthService(); });

  describe('verifySessionToken', () => {
    it('returns false for empty token', async () => {
      const result = await service.verifySessionToken('');
      expect(result).toBe(false);
    });
    it('returns false for malformed token', async () => {
      const result = await service.verifySessionToken('bad token!@#');
      expect(result).toBe(false);
    });
  });

  describe('login', () => {
    it('throws for invalid email', async () => {
      await expect(service.login('notanemail', 'password123')).rejects.toThrow('Invalid email');
    });
  });
});
