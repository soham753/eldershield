import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'surface' | 'soft' | 'highlight';
}

export function Card({
  children,
  variant = 'surface',
  className = '',
  ...props
}: CardProps) {
  let bgClasses = 'bg-white border-[#E3DDD2]';
  if (variant === 'soft') bgClasses = 'bg-[#F5EFE6] border-[#EDE7DC]';
  if (variant === 'highlight') bgClasses = 'bg-[#E6F4EE] border-[#0B6B4F]/20';

  return (
    <div
      className={`rounded-3xl border p-5 sm:p-6 shadow-soft transition-all ${bgClasses} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
