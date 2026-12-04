import React from 'react';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export function LoadingSpinner({ size = 'md', label }: Props) {
  const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8' };
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`${sizes[size]} rounded-full border-2 border-dark-outline-variant/30 border-t-dark-secondary animate-spin`}
      />
      {label && <span className="text-dark-outline font-body text-[12px]">{label}</span>}
    </div>
  );
}
