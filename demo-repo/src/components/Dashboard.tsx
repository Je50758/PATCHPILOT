import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { UserProfile } from './UserProfile';

export function Dashboard() {
  const { user, logout } = useAuth();
  return (
    <div className="dashboard">
      <header>
        <h1>Dashboard</h1>
        <button onClick={logout}>Sign Out</button>
      </header>
      {user && <UserProfile userId={user.id} />}
    </div>
  );
}
