import React from 'react';

interface IconButtonProps {
  title: string;
  variant?: 'default' | 'danger';
  onClick: () => void;
  children: React.ReactNode;
}

export function IconButton({ title, variant = 'default', onClick, children }: IconButtonProps) {
  const variantClasses = variant === 'danger'
    ? 'text-danger hover:bg-danger-surface dark:hover:bg-danger-surface-on-dark/30'
    : 'text-icon dark:text-icon-on-dark hover:bg-surface-icon-hover dark:hover:bg-surface-icon-hover-on-dark';
  return (
    <button type="button" title={title} onClick={onClick} className={`p-2 ${variantClasses} rounded-full transition-colors`}>
      {children}
    </button>
  );
}
