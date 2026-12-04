import React from 'react';
import { useNotifications } from '../hooks/useNotifications';

export function NotificationBanner() {
  const { notifications, dismiss } = useNotifications();
  if (!notifications.length) return null;
  return (
    <div className="notification-banner">
      {notifications.map(n => (
        <div key={n.id} className={`notification ${n.type}`}>
          <span>{n.message}</span>
          <button onClick={() => dismiss(n.id)}>×</button>
        </div>
      ))}
    </div>
  );
}
