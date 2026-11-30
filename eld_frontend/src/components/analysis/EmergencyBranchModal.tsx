import { useEffect } from 'react';
import { AlertCircle, Building2, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';

interface EmergencyBranchModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
}

export function EmergencyBranchModal({
  isOpen,
  language,
  onClose,
}: EmergencyBranchModalProps) {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75"
    >
      <div className="card w-full max-w-lg p-6 bg-white shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-bad" />
            <h2 className="text-xl font-bold text-bad">
              {t.emergencyModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="text-mut hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm text-mut mb-4">
          {t.emergencyModalSub}
        </p>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-bad/30 bg-badS p-3.5">
            <div className="flex items-center gap-2 font-bold text-sm text-bad">
              <Building2 className="h-4 w-4 shrink-0" />
              <span>{t.freezeBankAction}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-warn/30 bg-warnS p-3.5">
            <div className="flex items-center gap-2 font-bold text-sm text-warn">
              <PhoneCall className="h-4 w-4 shrink-0" />
              <span>{t.call1930NowAction}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-ok/30 bg-okS p-3.5">
            <div className="flex items-center gap-2 font-bold text-sm text-[#066C4A]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{t.reportCybercrimeAction}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <a
            href="tel:1930"
            className="btn b-red"
            style={{ margin: 0 }}
          >
            <PhoneCall className="h-4 w-4" />
            <span>{t.call1930NowBtn}</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="btn b-line"
            style={{ margin: 0 }}
          >
            {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
