import React from 'react';
import { LoginForm } from './LoginForm';
import { Dashboard } from './Dashboard';
import { useAuth } from '../hooks/useAuth';
import { AppRouter } from './AppRouter';

export default function App() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="app-container">
      <AppRouter>
        {isAuthenticated ? <Dashboard /> : <LoginForm />}
      </AppRouter>
    </div>
  );
}

export { AppRouter };
