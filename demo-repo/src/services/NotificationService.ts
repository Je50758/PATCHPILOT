import { ApiClient } from '../api/ApiClient';
import { UserRepository } from '../repositories/UserRepository';

export interface NotificationPayload {
  userId: string;
  type: 'email' | 'push' | 'in-app';
  message: string;
  metadata?: Record<string, unknown>;
}

export class NotificationService {
  private apiClient: ApiClient;
  private userRepo: UserRepository;

  constructor() {
    this.apiClient = new ApiClient();
    this.userRepo = new UserRepository();
  }

  async send(payload: NotificationPayload): Promise<void> {
    const user = await this.userRepo.findById(payload.userId);
    if (!user) throw new Error('User not found');
    await this.apiClient.request('POST', '/notifications/send', {
      ...payload,
      userEmail: user.email,
    });
  }

  async getHistory(userId: string): Promise<NotificationPayload[]> {
    return this.apiClient.request('GET', `/notifications/history/${userId}`);
  }
}
