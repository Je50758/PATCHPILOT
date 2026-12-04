import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'outline';
}

export function Badge({ children, className = '', variant = 'outline' }: BadgeProps) {
  const base = 'inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[11px] font-medium border';
  const styles = variant === 'outline'
    ? 'bg-dark-surface-container-lowest border-dark-outline-variant/40 text-dark-on-surface-variant'
    : 'bg-dark-primary-container/25 border-dark-primary/30 text-dark-primary';
  return <span className={`${base} ${styles} ${className}`}>{children}</span>;
}
