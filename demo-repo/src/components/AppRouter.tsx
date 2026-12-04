import React from 'react';
import { NotificationBanner } from './NotificationBanner';

interface AppRouterProps {
  children: React.ReactNode;
}

export function AppRouter({ children }: AppRouterProps) {
  return (
    <div className="router-wrapper">
      <NotificationBanner />
      {children}
    </div>
  );
}
