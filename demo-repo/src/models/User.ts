export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: number;
  lastLogin: number | null;
}

export type UserRole = 'admin' | 'editor' | 'viewer' | 'guest';

export interface UserSession {
  userId: string;
  token: string;
  expiresAt: number;
  createdAt: number;
}

export interface AuthPayload {
  email: string;
  password: string;
}
