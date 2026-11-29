import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'default' | 'large';
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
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
        ? 'min-h-[var(--btn-lg-height)] px-6 py-3 text-[1.0625rem]'
        : 'min-h-[var(--btn-height)] px-5 py-2.5 text-[1rem]';

    let variantClasses = '';
    switch (variant) {
      case 'primary':
        variantClasses = disabled
          ? 'bg-[#E3DDD2] text-[#4A5B6C] cursor-not-allowed border border-[#E3DDD2]'
          : 'bg-[#0B6B4F] text-white hover:bg-[#095740] active:scale-[0.98] shadow-soft';
        break;
      case 'secondary':
        variantClasses = disabled
          ? 'border-2 border-[#E3DDD2] text-[#4A5B6C] bg-white cursor-not-allowed'
          : 'border-2 border-[#0B6B4F] text-[#0B6B4F] bg-white hover:bg-[#E6F4EE] active:scale-[0.98]';
        break;
      case 'danger':
        variantClasses = disabled
          ? 'bg-[#E3DDD2] text-[#4A5B6C] cursor-not-allowed'
          : 'bg-[#B42318] text-white hover:bg-[#991B1B] active:scale-[0.98] shadow-soft';
        break;
      case 'ghost':
        variantClasses = 'bg-transparent text-[#12263A] hover:bg-[#F5EFE6] active:scale-[0.98]';
        break;
    }

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={`inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold tracking-tight transition-all duration-150 focus-visible:outline-3 focus-visible:outline-[#0B6B4F] focus-visible:outline-offset-2 select-none ${
          fullWidth ? 'w-full' : ''
        } ${sizeClasses} ${variantClasses} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
