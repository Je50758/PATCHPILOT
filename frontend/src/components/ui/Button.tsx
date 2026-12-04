import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export function Button({ variant = 'ghost', size = 'md', className = '', children, ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center gap-1.5 font-label font-semibold rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
  const sizes = {
    sm: 'px-3 py-1 text-[11px]',
    md: 'px-4 py-1.5 text-[12px]',
    lg: 'px-5 py-2 text-[13px]',
  };
  const variants = {
    primary: 'bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary/80',
    secondary: 'bg-dark-secondary text-dark-on-secondary hover:opacity-90',
    ghost: 'text-dark-on-surface-variant hover:bg-dark-surface-container-high hover:text-dark-on-surface',
    danger: 'bg-dark-error-container/20 text-dark-error border border-dark-error/30 hover:bg-dark-error-container/40',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
