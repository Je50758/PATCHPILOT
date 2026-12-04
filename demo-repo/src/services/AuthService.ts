import { ApiClient } from '../api/ApiClient';
import { UserRepository } from '../repositories/UserRepository';
import { validateEmail, sanitizeToken, validateRole } from '../utils/Validation';

export interface LoginResult {
  user: { id: string; email: string; role: string };
  token: string;
  expiresAt: number;
}

export class AuthService {
  private apiClient: ApiClient;
  private userRepository: UserRepository;

  constructor() {
    this.apiClient = new ApiClient();
    this.userRepository = new UserRepository();
  }

  async login(email: string, password: string): Promise<LoginResult> {
    if (!validateEmail(email)) throw new Error('Invalid email format');
    const response = await this.apiClient.request('POST', '/auth/login', { email, password });
    const token = sanitizeToken(response.token);
    const user = await this.userRepository.findById(response.userId);
    if (!validateRole(user.role)) throw new Error('Invalid user role');
    await this.userRepository.updateLastLogin(user.id);
    return { user, token, expiresAt: response.expiresAt };
  }

  async verifySessionToken(token: string): Promise<boolean> {
    const clean = sanitizeToken(token);
    if (!clean) return false;
    const response = await this.apiClient.request('POST', '/auth/verify', { token: clean });
    return response.valid === true;
  }

  async refreshAuthToken(token: string): Promise<string> {
    const clean = sanitizeToken(token);
    const response = await this.apiClient.request('POST', '/auth/refresh', { token: clean });
    return sanitizeToken(response.newToken);
  }

  async revokeSession(token: string): Promise<void> {
    const clean = sanitizeToken(token);
    await this.apiClient.request('POST', '/auth/revoke', { token: clean });
  }
}
