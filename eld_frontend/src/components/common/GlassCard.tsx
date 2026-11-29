import React from 'react';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'default' | 'strong' | 'mint' | 'coral' | 'gold';
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function GlassCard({
  children,
  variant = 'default',
  interactive = false,
  padding = 'md',
  className = '',
  ...props
}: GlassCardProps) {
  const variantClasses: Record<NonNullable<GlassCardProps['variant']>, string> = {
    default: 'liquid-glass',
    strong: 'liquid-glass-strong',
    mint: 'liquid-glass-mint',
    coral: 'liquid-glass-coral',
    gold: 'liquid-glass-gold',
  };

  const padClasses: Record<NonNullable<GlassCardProps['padding']>, string> = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  const interactiveClasses = interactive
    ? 'transition-all duration-300 hover:-translate-y-0.5 hover:shadow-glass-hover active:scale-[0.99]'
    : 'transition-all duration-300';

  return (
    <div
      className={`rounded-3xl ${variantClasses[variant]} ${padClasses[padding]} ${interactiveClasses} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
