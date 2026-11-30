import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Send, Upload, X } from 'lucide-react';
import { STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';

interface ScreenshotCheckModalProps {
  isOpen: boolean;
  language: LanguageCode;
  isSubmitting: boolean;
  onShowToast?: (message: string) => void;
  onSubmit: (text: string) => void;
  onClose: () => void;
}

export function ScreenshotCheckModal({
  isOpen,
  language,
  isSubmitting,
  onShowToast,
  onSubmit,
  onClose,
}: ScreenshotCheckModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const t = STRINGS[language];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseSample = () => {
    setFileName('whatsapp-kyc-scam-screenshot.png');
    setPreviewUrl('sample');
    const samples: Record<LanguageCode, string> = {
      gu: 'SMS: તમારું બેંક ખાતું અને KYC આજે રાત્રે બંધ થઈ જશે. અપડેટ કરવા તરત OTP આપો અથવા bit.ly લિંક ખોલો.',
      hi: 'SMS: आपका बैंक खाता और KYC आज रात बंद हो जाएगा। अपडेट करने के लिए तुरंत OTP साझा करें।',
      mr: 'SMS: तुमचे बँक खाते आणि KYC आज रात्री बंद होईल. त्वरित OTP द्या किंवा लिंक उघडा.',
      ta: 'SMS: இன்றிரவு உங்கள் வங்கிக் கணக்கு & KYC முடக்கப்படும். உடனே OTP பகிரவும்.',
      bn: 'SMS: আজ রাতে আপনার ব্যাংক অ্যাকাউন্ট ও KYC বন্ধ হয়ে যাবে। এখনই OTP দিন বা লিংকে ক্লিক করুন।',
      en: 'SMS: Dear Customer, your bank account and KYC will be blocked tonight. Share OTP or click link immediately.',
    };
    setNote(samples[language] || samples.en);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const payloadText = note.trim();
    if (!payloadText) return;
    onSubmit(payloadText);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75"
    >
      <div className="card w-full max-w-lg p-6 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4 border-b border-line pb-3">
          <div>
            <h2 className="text-xl font-bold">{t.uploadScreenshotBtn}</h2>
            <p className="mt-1 text-xs text-mut">
              {t.screenshotUnavailableHint}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-mut hover:text-ink"
            aria-label={t.closeBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            ref={fileInputRef}
            type="file"
            disabled
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onClick={() => onShowToast?.(t.toastFeatureNeedsKey)}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center cursor-pointer hover:border-blue bg-[#FAFBFD] transition"
          >
            {previewUrl ? (
              <div className="flex items-center gap-2 text-ok font-bold text-sm">
                <ImageIcon className="h-5 w-5" />
                <span className="truncate max-w-xs">{fileName}</span>
              </div>
            ) : (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blueS text-blue">
                  <Upload className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-ink">
                  {t.screenshotUnavailableTitle}
                </span>
              </>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-mut mb-1">
              {t.textCheckInstruction}
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.screenshotPlaceholder}
              className="w-full rounded-xl border border-line p-3 text-sm focus:border-blue focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleUseSample}
              className="btn b-line text-xs font-semibold"
              style={{ flex: 1, margin: 0, padding: '0.65rem' }}
            >
              {t.tryAnExampleTitle}
            </button>
          </div>

          <div className="row mt-2">
            <button
              type="submit"
              disabled={isSubmitting || !note.trim()}
              className="b-blue btn"
              style={{ flex: 1, margin: 0 }}
            >
              <Send className="h-4 w-4" />
              <span>{isSubmitting ? t.checkingThinking : t.checkNowBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn b-line"
              style={{ width: 'auto', margin: 0 }}
            >
              {t.cancelBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
