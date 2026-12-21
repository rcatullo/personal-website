import React from 'react';

interface GradientHoverTextProps {
  children: React.ReactNode;
  wrapperClassName?: string;
  gradientClassName?: string;
  plainClassName?: string;
}

export function GradientHoverText({ children, wrapperClassName = 'relative', gradientClassName = 'absolute', plainClassName = 'relative text-ink dark:text-ink-inverse' }: GradientHoverTextProps) {
  return (
    <span className={`group transition duration-500 ease-in-out ${wrapperClassName}`}>
      <span className={`${gradientClassName} bg-gradient-to-r from-light-platinum via-light-aztec-gold to-light-dirty-brown dark:from-dirty-brown dark:via-aztec-gold dark:to-platinum bg-clip-text text-transparent transition-opacity duration-500 ease-in-out opacity-0 group-hover:opacity-100 cursor-pointer`}>{children}</span>
      <span className={`${plainClassName} transition-opacity duration-500 ease-in-out group-hover:opacity-0 cursor-pointer`}>{children}</span>
    </span>
  );
}
