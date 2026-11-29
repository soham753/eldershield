import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function BottomSheet({ isOpen, title, onClose, children }: BottomSheetProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
    >
      {/* Solid high-contrast backdrop, NO translucent blur */}
      <div
        className="fixed inset-0 bg-[#12263A] opacity-75 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Solid Sheet Container */}
      <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#E3DDD2] bg-[#FFFFFF] p-6 sm:p-8 shadow-raised transition-transform">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#E3DDD2] pb-4">
          <h2 id="sheet-title" className="text-2xl font-bold text-[#12263A]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5EFE6] text-[#12263A] hover:bg-[#E3DDD2] transition"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div>{children}</div>
      </div>
    </div>
  );
}
