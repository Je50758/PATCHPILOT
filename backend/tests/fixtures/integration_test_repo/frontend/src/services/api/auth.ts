/**
 * Auth service - circular dependency with client.ts
 */
import { ApiClient } from './client';

let currentToken: string | null = null;

export function getAuthToken(): string | null {
  return currentToken;
}

export async function login(username: string, password: string) {
  // Circular: auth imports client, client imports auth
  const client = new ApiClient();
  const response = await client.request('/login');
  currentToken = 'token123';
  return currentToken;
}
