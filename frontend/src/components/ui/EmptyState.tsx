import React from 'react';

interface Props {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 px-6 text-center">
      <div className="text-dark-outline/50">{icon}</div>
      <div>
        <h3 className="font-title font-semibold text-dark-on-surface text-[15px]">{title}</h3>
        {description && <p className="text-dark-outline font-body text-[12px] mt-1 max-w-xs">{description}</p>}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
