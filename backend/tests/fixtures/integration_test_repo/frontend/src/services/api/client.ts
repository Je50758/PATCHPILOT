/**
 * API client - circular dependency with auth.ts
 */
import { getAuthToken } from './auth';

export class ApiClient {
  async request(url: string) {
    const token = getAuthToken();
    return fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
  }
}
