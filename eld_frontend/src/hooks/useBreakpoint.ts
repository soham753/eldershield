import { useEffect, useState } from 'react';

export interface BreakpointState {
  isDesktop: boolean;
  isMobile: boolean;
}

const DESKTOP_QUERY = '(min-width: 1024px)';

export function useBreakpoint(): BreakpointState {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(DESKTOP_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);

    setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return {
    isDesktop,
    isMobile: !isDesktop,
  };
}
