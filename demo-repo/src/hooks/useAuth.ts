import { useState, useCallback } from 'react';
import { AuthService } from '../services/AuthService';
import { ApiClient } from '../api/ApiClient';

export interface AuthState {
  isAuthenticated: boolean;
  user: { id: string; email: string; role: string } | null;
  token: string | null;
}

const authService = new AuthService();
const apiClient = new ApiClient();

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    user: null,
    token: null,
  });

  const login = useCallback(async (email: string, password: string) => {
    const result = await authService.login(email, password);
    apiClient.setAuthHeader(result.token);
    setState({ isAuthenticated: true, user: result.user, token: result.token });
    return result;
  }, []);

  const logout = useCallback(async () => {
    if (state.token) {
      await authService.revokeSession(state.token);
    }
    setState({ isAuthenticated: false, user: null, token: null });
  }, [state.token]);

  return { ...state, login, logout };
}
