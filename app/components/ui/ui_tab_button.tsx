import React from 'react';

interface TabButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isActive: boolean;
  children: React.ReactNode;
}

export const TabButton: React.FC<TabButtonProps> = ({
  isActive,
  children,
  ...props
}) => {
  const baseClasses = 'px-4 py-2 font-medium text-sm';
  const activeClasses = 'text-ink border-t-2 border-ink dark:text-ink-inverse dark:border-ink-inverse';
  const inactiveClasses = 'text-subtle hover:text-subtle-hover';

  return (
    <button
      className={`${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
      {...props}
    >
      {children}
    </button>
  );
};
