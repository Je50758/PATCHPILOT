/**
 * Auth hook - uses alias import
 */
import { validateEmail, validatePassword } from '@/utils/validation';

export function useAuth() {
  const login = (email: string, password: string) => {
    if (!validateEmail(email)) {
      throw new Error('Invalid email');
    }
    if (!validatePassword(password)) {
      throw new Error('Invalid password');
    }
    return { token: 'abc123' };
  };
  
  return { login };
}
