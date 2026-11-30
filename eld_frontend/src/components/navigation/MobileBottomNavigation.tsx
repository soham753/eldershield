import { BookOpen, CalendarDays, Clock, HeartPulse, Home, NotebookPen, ShieldCheck, Users } from 'lucide-react';
import { STRINGS } from '../../i18n';
import type { ActiveTab, LanguageCode } from '../../types/api';

export interface MobileBottomNavigationProps {
  language: LanguageCode;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function MobileBottomNavigation({
  language,
  activeTab,
  onTabChange,
}: MobileBottomNavigationProps) {
  const t = STRINGS[language];

  const navItems: { key: ActiveTab; label: string; icon: typeof Home }[] = [
    { key: 'home', label: t.navHome, icon: Home },
    { key: 'check', label: t.navCheck, icon: ShieldCheck },
    { key: 'routine', label: t.navRoutine, icon: HeartPulse },
    { key: 'notes', label: t.navNotes, icon: NotebookPen },
    { key: 'schedule', label: t.navSchedule, icon: CalendarDays },
    { key: 'history', label: t.navHistory, icon: Clock },
    { key: 'family', label: t.navFamily, icon: Users },
    { key: 'learn', label: t.navLearnShort, icon: BookOpen },
  ];

  return (
    <aside
      aria-label="Mobile Navigation"
      className="mobile-navigation"
    >
      <nav>
        {navItems.map((tab) => {
          const isActive = activeTab === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={isActive ? 'on' : ''}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
