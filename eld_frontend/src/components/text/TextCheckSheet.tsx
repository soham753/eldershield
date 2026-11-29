import React, { useState } from 'react';
import { Clipboard, Send, X } from 'lucide-react';
import { STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';
import { GlassButton } from '../common/GlassButton';

interface TextCheckSheetProps {
  isOpen: boolean;
  language: LanguageCode;
  isSubmitting: boolean;
  onSubmit: (text: string) => void;
  onClose: () => void;
}

export function TextCheckSheet({
  isOpen,
  language,
  isSubmitting,
  onSubmit,
  onClose,
}: TextCheckSheetProps) {
  const [text, setText] = useState('');
  if (!isOpen) return null;

  const t = STRINGS[language];

  const handlePaste = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText) setText(clipboardText);
    } catch {
      // Clipboard permission unavailable
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isSubmitting) return;
    onSubmit(text.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-[#142B3D]/55 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="liquid-glass-strong relative z-10 w-full max-w-xl rounded-t-3xl sm:rounded-3xl p-6 sm:p-8">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-[#142B3D]">
              {t.textCheckTitle}
            </h2>
            <p className="mt-1 text-base text-[#142B3D]/75">
              {t.textCheckInstruction}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#142B3D] hover:bg-white transition"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="relative">
            <textarea
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.textCheckPlaceholder}
              className="w-full rounded-2xl border border-white/90 bg-white/80 p-4 text-lg text-[#142B3D] focus:border-[#087A5B] focus:bg-white focus:outline-none transition leading-relaxed"
            />
            <button
              type="button"
              onClick={handlePaste}
              className="absolute right-3 bottom-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#64DCCB]/60 bg-[#E1F8F1] px-4 py-1.5 text-sm font-bold text-[#087A5B] hover:bg-[#087A5B] hover:text-white transition"
            >
              <Clipboard className="h-4 w-4" />
              <span>{t.pasteClipboardBtn}</span>
            </button>
          </div>

          <GlassButton
            type="submit"
            variant="primary"
            size="large"
            fullWidth
            disabled={!text.trim() || isSubmitting}
          >
            <Send className="h-5 w-5" />
            <span>{isSubmitting ? t.analyzingStep2 : t.checkNowBtn}</span>
          </GlassButton>
        </form>
      </div>
    </div>
  );
}
