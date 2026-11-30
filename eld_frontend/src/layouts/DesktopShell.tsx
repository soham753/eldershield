import React, { useRef } from 'react';
import {
  BookOpen,
  Clock,
  CalendarDays,
  NotebookPen,
  HeartPulse,
  Home,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { LANGUAGE_LABELS, STRINGS } from '../i18n';
import type { ActiveTab, LanguageCode } from '../types/api';

interface DesktopShellProps {
  language: LanguageCode;
  activeTab: ActiveTab;
  fontSize: 'normal' | 'large' | 'xlarge';
  onTabChange: (tab: ActiveTab) => void;
  onLanguageChange: (lang: LanguageCode) => void;
  onFontSizeChange: (size: 'normal' | 'large' | 'xlarge') => void;
  onOpenSettings: () => void;
  onTriggerDemoPanel: () => void;
  children: React.ReactNode;
}

export function DesktopShell({
  language,
  activeTab,
  fontSize,
  onTabChange,
  onLanguageChange,
  onFontSizeChange,
  onOpenSettings,
  onTriggerDemoPanel,
  children,
}: DesktopShellProps) {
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

  const navItems: { key: ActiveTab; label: string; icon: React.ReactNode }[] = [
    {
      key: 'home',
      label: t.navHome,
      icon: <Home className="h-5 w-5 shrink-0" />,
    },
    {
      key: 'check',
      label: t.navCheck,
      icon: <ShieldCheck className="h-5 w-5 shrink-0" />,
    },
    {
      key: 'routine',
      label: t.navRoutine,
      icon: <HeartPulse className="h-5 w-5 shrink-0" />,
    },
    { key: 'notes', label: t.navNotes, icon: <NotebookPen className="h-5 w-5 shrink-0" /> },
    { key: 'schedule', label: t.navSchedule, icon: <CalendarDays className="h-5 w-5 shrink-0" /> },
    {
      key: 'history',
      label: t.navHistory,
      icon: <Clock className="h-5 w-5 shrink-0" />,
    },
    {
      key: 'family',
      label: t.navFamily,
      icon: <Users className="h-5 w-5 shrink-0" />,
    },
    {
      key: 'learn',
      label: t.navLearn,
      icon: <BookOpen className="h-5 w-5 shrink-0" />,
    },
  ];

  return (
    <div className="app">
      {/* Sticky Dark Navy Sidebar (256px) */}
      <aside aria-label="Desktop Sidebar Navigation">
        <button
          type="button"
          className="brand cursor-pointer select-none"
          onMouseDown={handlePressStart}
          onMouseUp={handlePressEnd}
          onTouchStart={handlePressStart}
          onTouchEnd={handlePressEnd}
          onClick={() => onTabChange('home')}
        >
          <div className="logo" id="logo">
            <ShieldCheck className="h-6 w-6 text-white" />
          </div>
          <div>
            <b>{t.appName}</b>
            <small>{t.appTagline}</small>
          </div>
        </button>

        <nav id="nav">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                className={isActive ? 'on' : ''}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="side-foot">
          <div>
            <div className="cap">{t.languageLabel}</div>
            <div className="grid grid-cols-3 gap-1 bg-[#1B2B44] p-1 rounded-xl" id="langs">
              {(['gu', 'hi', 'en', 'mr', 'ta', 'bn'] as LanguageCode[]).map((code) => {
                const meta = LANGUAGE_LABELS[code];
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onLanguageChange(code)}
                    aria-pressed={language === code}
                    className={`py-1.5 px-1 rounded-lg text-xs font-bold transition text-center ${
                      language === code
                        ? 'bg-white text-ink shadow-sm'
                        : 'text-[#B9C5D8] hover:bg-[#25395A]'
                    }`}
                  >
                    {meta.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="cap">{t.textSizeLabel}</div>
            <div className="seg" id="sizes">
              <button
                type="button"
                onClick={() => onFontSizeChange('normal')}
                aria-pressed={fontSize === 'normal'}
                className={fontSize === 'normal' ? 'on' : ''}
              >
                A
              </button>
              <button
                type="button"
                onClick={() => onFontSizeChange('large')}
                aria-pressed={fontSize === 'large'}
                className={fontSize === 'large' ? 'on' : ''}
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => onFontSizeChange('xlarge')}
                aria-pressed={fontSize === 'xlarge'}
                className={fontSize === 'xlarge' ? 'on' : ''}
              >
                A++
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold text-[#8798B3] hover:bg-ink2 hover:text-white transition"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>{t.settingsTitle}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main id="main" className={activeTab === 'check' || activeTab === 'chat' ? 'assistant-main' : undefined}>
        {children}
      </main>
    </div>
  );
}
