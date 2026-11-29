import React from 'react';

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'glass' | 'mint' | 'coral' | 'gold' | 'ghost';
  size?: 'default' | 'large' | 'compact';
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      variant = 'primary',
      size = 'default',
      fullWidth = false,
      disabled = false,
      className = '',
      children,
      ...props
    },
    ref,
  ) => {
    const sizeClasses =
      size === 'large'
        ? 'min-h-[56px] px-6 py-3.5 text-base sm:text-[1.0625rem] rounded-2xl'
        : size === 'compact'
          ? 'min-h-[44px] px-4 py-2 text-sm rounded-xl'
          : 'min-h-[48px] px-5 py-2.5 text-base rounded-2xl';

    let variantClasses = '';
    if (disabled) {
      variantClasses =
        'bg-white/45 text-[#142B3D]/45 border border-white/60 cursor-not-allowed shadow-none';
    } else {
      switch (variant) {
        case 'primary':
          variantClasses =
            'bg-gradient-to-br from-[#087A5B] to-[#065E46] text-white border border-white/25 shadow-glass hover:shadow-glass-hover hover:brightness-105 active:scale-[0.98]';
          break;
        case 'glass':
          variantClasses =
            'liquid-glass-strong text-[#142B3D] hover:bg-white/90 hover:shadow-glass-hover active:scale-[0.98]';
          break;
        case 'mint':
          variantClasses =
            'liquid-glass-mint text-[#087A5B] hover:border-[#64DCCB]/70 hover:shadow-glass-hover active:scale-[0.98]';
          break;
        case 'coral':
          variantClasses =
            'bg-gradient-to-br from-[#FF746D] to-[#E24A43] text-white border border-white/30 shadow-coral hover:brightness-105 active:scale-[0.98]';
          break;
        case 'gold':
          variantClasses =
            'liquid-glass-gold text-[#7A4400] hover:brightness-105 active:scale-[0.98]';
          break;
        case 'ghost':
          variantClasses =
            'bg-white/25 hover:bg-white/55 text-[#142B3D] border border-transparent hover:border-white/70 active:scale-[0.98]';
          break;
      }
    }

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={`inline-flex items-center justify-center gap-2.5 font-bold tracking-tight transition-all duration-200 select-none ${
          fullWidth ? 'w-full' : ''
        } ${sizeClasses} ${variantClasses} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  },
);

GlassButton.displayName = 'GlassButton';
