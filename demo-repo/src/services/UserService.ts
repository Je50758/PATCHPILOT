import { UserRepository } from '../repositories/UserRepository';
import { AuthService } from './AuthService';
import { validateRole } from '../utils/Validation';

export interface UserUpdatePayload {
  name?: string;
  role?: string;
}

export class UserService {
  private repo: UserRepository;
  private auth: AuthService;

  constructor() {
    this.repo = new UserRepository();
    this.auth = new AuthService();
  }

  async getProfile(userId: string, token: string) {
    const isValid = await this.auth.verifySessionToken(token);
    if (!isValid) throw new Error('Unauthorized');
    return this.repo.findById(userId);
  }

  async updateRole(userId: string, role: string, token: string) {
    if (!validateRole(role)) throw new Error('Invalid role');
    const isValid = await this.auth.verifySessionToken(token);
    if (!isValid) throw new Error('Unauthorized');
    return this.repo.updateRole(userId, role);
  }
}
