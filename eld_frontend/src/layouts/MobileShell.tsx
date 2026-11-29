import React, { useRef } from 'react';
import { PhoneCall, Settings, ShieldCheck } from 'lucide-react';
import { MobileBottomNavigation } from '../components/navigation/MobileBottomNavigation';
import { LANGUAGE_LABELS, STRINGS } from '../i18n';
import type { ActiveTab, LanguageCode } from '../types/api';

export type { ActiveTab };

interface MobileShellProps {
  language: LanguageCode;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onLanguageChange?: (lang: LanguageCode) => void;
  onOpenLanguagePicker: () => void;
  onOpenSettings: () => void;
  onTriggerDemoPanel: () => void;
  hideBottomNav?: boolean;
  children: React.ReactNode;
}

export function MobileShell({
  language,
  activeTab,
  onTabChange,
  onLanguageChange,
  onOpenLanguagePicker,
  onOpenSettings,
  onTriggerDemoPanel,
  hideBottomNav = false,
  children,
}: MobileShellProps) {
  const t = STRINGS[language];
  const timerRef = useRef<number | null>(null);

  const handlePressStart = () => {
    timerRef.current = window.setTimeout(() => {
      onTriggerDemoPanel();
    }, 2000);
  };

  const handlePressEnd = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <div className="min-h-screen bg-mist text-ink flex flex-col">
      {/* Compact Top Mobile Utility Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4 shadow-sm">
        <button
          type="button"
          onMouseDown={handlePressStart}
          onMouseUp={handlePressEnd}
          onTouchStart={handlePressStart}
          onTouchEnd={handlePressEnd}
          onClick={() => onTabChange('home')}
          className="flex items-center gap-2 cursor-pointer select-none"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue to-[#6F8BFF] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="font-bricolage text-base font-bold text-ink">
            {t.appName}
          </span>
        </button>

        <div className="flex items-center gap-2">
          {/* Quick Language Cycle Button */}
          <button
            type="button"
            onClick={onOpenLanguagePicker}
            className="flex min-h-11 items-center rounded-lg bg-mist px-3 text-sm font-bold text-ink hover:bg-blueS transition"
            aria-label={t.languageLabel}
          >
            {LANGUAGE_LABELS[language]?.short || 'EN'}
          </button>

          {/* SOS 1930 */}
          <a
            href="tel:1930"
            className="flex min-h-11 items-center gap-1 rounded-lg bg-bad px-3 text-sm font-bold text-white shadow-sm"
            aria-label={t.emergency1930}
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>1930</span>
          </a>

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white text-mut hover:text-ink"
            aria-label={t.settingsTitle}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="main" className="flex-1 pb-24">
        {children}
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      {!hideBottomNav && (
        <MobileBottomNavigation
          language={language}
          activeTab={activeTab}
          onTabChange={onTabChange}
        />
      )}
    </div>
  );
}
