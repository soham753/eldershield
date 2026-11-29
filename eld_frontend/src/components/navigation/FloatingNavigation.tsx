import { useRef } from 'react';
import { BookOpen, History, Home, MessageCircle, PhoneCall, Settings, ShieldCheck, Users } from 'lucide-react';
import { LANGUAGE_LABELS, STRINGS } from '../../i18n';
import type { ActiveTab, LanguageCode } from '../../types/api';

export interface FloatingNavigationProps {
  language: LanguageCode;
  activeTab: ActiveTab;
  fontSize: 'normal' | 'large' | 'xlarge';
  onTabChange: (tab: ActiveTab) => void;
  onLanguageChange: (lang: LanguageCode) => void;
  onFontSizeChange: (size: 'normal' | 'large' | 'xlarge') => void;
  onOpenSettings: () => void;
  onTriggerDemoPanel: () => void;
}

export function FloatingNavigation({
  language,
  activeTab,
  fontSize,
  onTabChange,
  onLanguageChange,
  onFontSizeChange,
  onOpenSettings,
  onTriggerDemoPanel,
}: FloatingNavigationProps) {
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

  const navLinks: { key: ActiveTab; label: string; icon: typeof Home }[] = [
    { key: 'check', label: t.navHome, icon: Home },
    { key: 'chat', label: t.navChat, icon: MessageCircle },
    { key: 'history', label: t.navHistory, icon: History },
    { key: 'family', label: t.navFamily, icon: Users },
    { key: 'learn', label: t.navLearn, icon: BookOpen },
  ];

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-[1392px] px-6">
      <div className="liquid-glass-strong flex h-[72px] items-center justify-between gap-4 rounded-[26px] px-5 shadow-glass-nav">
        {/* Left: ElderShield Brand Logo (long-press 2s opens hidden demo panel) */}
        <div
          role="button"
          tabIndex={0}
          onMouseDown={handlePressStart}
          onMouseUp={handlePressEnd}
          onMouseLeave={handlePressEnd}
          onTouchStart={handlePressStart}
          onTouchEnd={handlePressEnd}
          onClick={() => onTabChange('check')}
          className="flex items-center gap-3 cursor-pointer select-none shrink-0"
        >
          <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#087A5B] via-[#0B8F6C] to-[#64DCCB] text-white shadow-glass">
            <ShieldCheck className="h-6 w-6" />
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#64DCCB] ring-2 ring-white" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-extrabold text-lg tracking-tight text-[#142B3D]">
              {t.appName}
            </span>
            <span className="text-[11px] font-semibold text-[#087A5B]">
              AI Guardian
            </span>
          </div>
        </div>

        {/* Center: Floating Glass Navigation Tabs */}
        <nav
          aria-label="Desktop Navigation"
          className="flex items-center gap-1 rounded-2xl bg-white/55 p-1 border border-white/80"
        >
          {navLinks.map((item) => {
            const isActive = activeTab === item.key;
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#087A5B] to-[#0A8D6A] text-white shadow-sm'
                    : 'text-[#142B3D]/75 hover:bg-white/80 hover:text-[#142B3D]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Language Switcher, Text Accessibility Controls, Settings, Emergency 1930 */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language Switcher: Gujarati | Hindi | English */}
          <div
            role="group"
            aria-label={t.languageLabel}
            className="flex items-center rounded-xl bg-white/60 p-1 border border-white/80"
          >
            {(['gu', 'hi', 'en'] as LanguageCode[]).map((code) => {
              const isSelected = language === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onLanguageChange(code)}
                  aria-pressed={isSelected}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    isSelected
                      ? 'bg-[#087A5B] text-white shadow-sm'
                      : 'text-[#142B3D]/80 hover:bg-white/85'
                  }`}
                >
                  {LANGUAGE_LABELS[code].native}
                </button>
              );
            })}
          </div>

          {/* Text Size Accessibility Controls (A / A+ / A++) */}
          <div
            role="group"
            aria-label={t.textSizeTitle}
            className="flex items-center rounded-xl bg-white/60 p-1 border border-white/80"
          >
            {[
              { key: 'normal' as const, label: 'A' },
              { key: 'large' as const, label: 'A+' },
              { key: 'xlarge' as const, label: 'A++' },
            ].map((sz) => {
              const isSelected = fontSize === sz.key;
              return (
                <button
                  key={sz.key}
                  type="button"
                  onClick={() => onFontSizeChange(sz.key)}
                  aria-pressed={isSelected}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    isSelected
                      ? 'bg-[#142B3D] text-white shadow-sm'
                      : 'text-[#142B3D]/70 hover:bg-white/85'
                  }`}
                >
                  {sz.label}
                </button>
              );
            })}
          </div>

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settingsTitle}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/70 border border-white/85 text-[#142B3D] hover:bg-white hover:shadow-sm transition"
          >
            <Settings className="h-5 w-5" />
          </button>

          {/* Emergency 1930 */}
          <a
            href="tel:1930"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF746D] to-[#E24A43] px-4 text-sm font-extrabold text-white shadow-coral hover:brightness-105 transition"
          >
            <PhoneCall className="h-4 w-4 shrink-0" />
            <span>{t.call1930Short}</span>
          </a>
        </div>
      </div>
    </header>
  );
}
