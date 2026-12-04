import { renderHook, act } from '@testing-library/react';
import { useAuth } from '../src/hooks/useAuth';

describe('useAuth hook', () => {
  it('initializes with unauthenticated state', () => {
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
  });
  it('exposes login and logout functions', () => {
    const { result } = renderHook(() => useAuth());
    expect(typeof result.current.login).toBe('function');
    expect(typeof result.current.logout).toBe('function');
  });
});
