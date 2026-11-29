import { useEffect } from 'react';

export interface ToastProps {
  message: string | null;
  onClose?: () => void;
  duration?: number;
}

export function Toast({ message, onClose, duration = 3200 }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      onClose?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, onClose, duration]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`toast ${message ? 'show' : ''}`}
    >
      {message}
    </div>
  );
}
