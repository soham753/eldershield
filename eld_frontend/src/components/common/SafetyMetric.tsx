import React, { useEffect, useState } from 'react';
import { GlassCard } from './GlassCard';

export interface SafetyMetricProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent?: 'emerald' | 'aqua' | 'coral' | 'gold';
  suffix?: string;
}

export function SafetyMetric({
  label,
  value,
  icon,
  accent = 'emerald',
  suffix = '',
}: SafetyMetricProps) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.getAttribute('data-reduced-motion') === 'true');

    if (prefersReduced) {
      setDisplayValue(value);
      return;
    }

    const startVal = displayValue;
    const diff = value - startVal;
    if (diff === 0) return;

    let raf = 0;
    const duration = 650;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(startVal + diff * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const iconBg: Record<NonNullable<SafetyMetricProps['accent']>, string> = {
    emerald: 'bg-[#E1F8F1] text-[#087A5B]',
    aqua: 'bg-[#64DCCB]/25 text-[#087A5B]',
    coral: 'bg-[#FF746D]/18 text-[#B92B27]',
    gold: 'bg-[#F2CF83]/30 text-[#945200]',
  };

  return (
    <GlassCard interactive padding="sm" className="flex items-center gap-3.5">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBg[accent]} shadow-inner`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold tracking-tight text-[#142B3D] leading-none">
          {displayValue}
          {suffix}
        </div>
        <div className="mt-1 text-xs sm:text-sm font-semibold text-[#142B3D]/70 truncate">
          {label}
        </div>
      </div>
    </GlassCard>
  );
}
