import React, { useEffect, useId, useRef } from 'react';
import type { GuardianExpression } from '../../types/api';

export interface GuardianCharacterProps {
  state?: GuardianExpression;
  /** Live normalized mic audio level 0..1 for voice-reactive ripples */
  audioLevel?: number;
  /** Size preset or pixel width */
  size?: 'sm' | 'md' | 'lg' | 'xl' | number;
  /** Optional caption pill rendered softly below */
  label?: string;
  /** Reserved integration slot if custom graphic is provided */
  assetSlot?: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

const SIZE_PX: Record<'sm' | 'md' | 'lg' | 'xl', number> = {
  sm: 120,
  md: 170,
  lg: 240,
  xl: 260,
};

type KavachMood = 'hello' | 'listen' | 'think' | 'safe' | 'warn' | 'danger';

function mapStateToMood(state: GuardianExpression): KavachMood {
  switch (state) {
    case 'listen':
    case 'listening':
      return 'listen';
    case 'think':
    case 'processing':
      return 'think';
    case 'safe':
    case 'success':
      return 'safe';
    case 'danger':
      return 'danger';
    case 'warn':
    case 'error':
      return 'warn';
    case 'speaking':
    case 'hello':
    case 'idle':
    default:
      return 'hello';
  }
}

export function GuardianCharacter({
  state = 'idle',
  audioLevel = 0,
  size = 'lg',
  label,
  assetSlot,
  className = '',
  onClick,
}: GuardianCharacterProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const containerRef = useRef<HTMLDivElement>(null);

  const px = typeof size === 'number' ? size : SIZE_PX[size] || 240;
  const mood = mapStateToMood(state);
  const isSpeaking = state === 'speaking';

  // Pointer tracking for pupils (--ex, --ey)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let raf = 0;
    const handlePointerMove = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const calc = (v: number) => `${Math.max(-1, Math.min(1, v * 3)) * 5}px`;
        el.style.setProperty('--ex', calc((e.clientX - cx) / window.innerWidth));
        el.style.setProperty('--ey', calc((e.clientY - cy) / window.innerHeight));
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (assetSlot) {
    return (
      <div
        className={`relative inline-flex flex-col items-center justify-center ${className}`}
        onClick={onClick}
      >
        {assetSlot}
        {label && (
          <span className="mt-2 text-xs font-semibold text-mut">{label}</span>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`kv ${className}`}
      data-mood={mood}
      onClick={onClick}
      role={onClick ? 'button' : 'img'}
      aria-label={label || `Kavach guardian character in ${mood} mood`}
      style={{
        width: `${px}px`,
        height: `${px * 0.98}px`,
        cursor: onClick ? 'pointer' : 'default',
        transform: audioLevel > 0.1 ? `scale(${1 + Math.min(0.06, audioLevel * 0.08)})` : undefined,
        transition: 'transform 0.15s ease-out',
      }}
    >
      <svg viewBox="0 0 244 240" width="100%" height="100%">
        <defs>
          <linearGradient id={`p${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFD6B3" />
            <stop offset="1" stopColor="#FFBD90" />
          </linearGradient>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#CC8D75" />
            <stop offset="1" stopColor="#A56650" />
          </linearGradient>
          <radialGradient id={`s${id}`} cx=".4" cy=".3" r=".9">
            <stop offset="0" stopColor="#2D8590" />
            <stop offset="1" stopColor="#1A5C66" />
          </radialGradient>
        </defs>

        {/* Soft shadow */}
        <ellipse className="sh" cx="122" cy="236" rx="56" ry="6" />

        {/* Radar wave rings for listen/danger */}
        <circle className="rg r1" cx="122" cy="120" r="84" />
        <circle className="rg r2" cx="122" cy="120" r="84" />

        {/* Character Body */}
        <g className="body">
          {/* Hands */}
          <g className="hand hl">
            <rect
              x="-16"
              y="-36"
              width="32"
              height="72"
              rx="16"
              transform="translate(50 166) rotate(24)"
              fill={`url(#p${id})`}
            />
          </g>
          <g className="hand hr">
            <rect
              x="-16"
              y="-36"
              width="32"
              height="72"
              rx="16"
              transform="translate(194 166) rotate(-24)"
              fill={`url(#p${id})`}
            />
          </g>

          {/* Ears */}
          <g className="ear el">
            <path
              d="M70 62C66 40 72 22 84 14c10 8 18 14 22 22C92 40 80 50 70 62z"
              fill="#0F5560"
            />
            <path
              d="M76 50C76 36 80 26 86 20"
              stroke="#6BB8C2"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
              opacity=".6"
            />
          </g>
          <g className="ear er">
            <path
              d="M174 62c4-22-2-40-14-48-10 8-18 14-22 22 14 4 26 14 36 26z"
              fill="#0F5560"
            />
            <path
              d="M168 50C168 36 164 26 158 20"
              stroke="#6BB8C2"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
              opacity=".6"
            />
          </g>

          {/* Antennae */}
          <g className="ant al">
            <rect x="57" y="48" width="3" height="22" fill="#1B2B3A" />
            <circle cx="58.5" cy="46" r="6" fill="#1B2B3A" />
            <circle cx="57" cy="44" r="1.8" fill="#fff" opacity=".4" />
          </g>
          <g className="ant ar">
            <rect x="184" y="48" width="3" height="22" fill="#1B2B3A" />
            <circle cx="185.5" cy="46" r="6" fill="#1B2B3A" />
            <circle cx="184" cy="44" r="1.8" fill="#fff" opacity=".4" />
          </g>

          {/* Headphone ear pads */}
          <ellipse cx="58" cy="88" rx="11" ry="27" fill="#1F6F78" />
          <ellipse cx="62" cy="88" rx="6" ry="22" fill="#2A8C96" opacity=".7" />
          <circle cx="56" cy="80" r="1.6" fill="#3FC4E3" />
          <circle cx="58" cy="96" r="1.6" fill="#3FC4E3" />

          <ellipse cx="186" cy="88" rx="11" ry="27" fill="#1F6F78" />
          <ellipse cx="182" cy="88" rx="6" ry="22" fill="#2A8C96" opacity=".7" />
          <circle cx="188" cy="80" r="1.6" fill="#3FC4E3" />
          <circle cx="186" cy="96" r="1.6" fill="#3FC4E3" />

          {/* Neck */}
          <rect x="102" y="118" width="40" height="20" rx="9" fill="#FFB98A" />

          {/* Torso Top */}
          <path
            d="M60 162C60 144 86 134 122 134s62 10 62 28v34H60z"
            fill={`url(#p${id})`}
          />
          <path
            d="M84 152c8-8 20-11 30-11"
            stroke="#fff"
            strokeWidth="3"
            opacity=".5"
            fill="none"
            strokeLinecap="round"
          />

          {/* Torso Bottom */}
          <path
            d="M58 180q34-8 50-2 14 5 28 0 16-6 50 2l4 32q0 20-22 21H78q-22-1-22-21z"
            fill={`url(#b${id})`}
          />
          <path
            d="M70 192v18"
            stroke="#fff"
            opacity=".25"
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Chest Gem */}
          <circle cx="122" cy="182" r="14" fill="#1F6F78" />
          <circle className="gem" cx="122" cy="182" r="9.5" />

          {/* Head outer shell */}
          <path
            d="M62 96C62 52 88 30 122 30s60 22 60 66c0 16-8 26-22 27H84c-14-1-22-11-22-27z"
            fill={`url(#p${id})`}
          />

          {/* Head visor */}
          <path
            d="M71 96C71 58 94 40 122 40s51 18 51 56c0 10-7 18-19 19H90c-12-1-19-9-19-19z"
            fill={`url(#s${id})`}
          />
          <path
            d="M84 70c4-14 16-22 30-24"
            stroke="#fff"
            strokeWidth="3"
            fill="none"
            opacity=".35"
            strokeLinecap="round"
          />
          <circle cx="84" cy="100" r="1.4" fill="#3FC4E3" opacity=".6" />
          <circle cx="160" cy="62" r="1.4" fill="#3FC4E3" opacity=".6" />
          <circle cx="150" cy="106" r="1.4" fill="#3FC4E3" opacity=".6" />

          {/* Left Eye */}
          <g className="eye">
            <g className="pp">
              <path className="e-h" d="M90 76q9-17 18 0" />
              <g className="pu e-o">
                <ellipse cx="99" cy="72" rx="8" ry="10" />
                <circle cx="101.5" cy="68" r="2.4" fill="#fff" />
              </g>
            </g>
          </g>

          {/* Right Eye */}
          <g className="eye">
            <g className="pp">
              <path className="e-h" d="M137 76q9-17 18 0" />
              <g className="pu e-o">
                <ellipse cx="146" cy="72" rx="8" ry="10" />
                <circle cx="148.5" cy="68" r="2.4" fill="#fff" />
              </g>
            </g>
          </g>

          {/* Mouth variants */}
          <ellipse
            className={`m m-o ${isSpeaking ? 'animate-pulse' : ''}`}
            cx="122"
            cy="95"
            rx="6"
            ry={isSpeaking ? 11 : 9}
          />
          <path className="m m-s" d="M110 92q12 15 24 0" />
          <path className="m m-w" d="M111 101q11-13 22 0" />
        </g>

        {/* Safe celebration sparkles */}
        <g className="spk">
          <path d="M26 30l2.8 7.2 7.2 2.8-7.2 2.8-2.8 7.2-2.8-7.2-7.2-2.8 7.2-2.8z" />
          <path d="M218 58l2.24 5.76 5.76 2.24-5.76 2.24-2.24 5.76-2.24-5.76-5.76-2.24 5.76-2.24z" />
          <path d="M214 187l2.52 6.48 6.48 2.52-6.48 2.52-2.52 6.48-2.52-6.48-6.48-2.52 6.48-2.52z" />
        </g>

        {/* Danger alert badge */}
        <g className="bang">
          <circle cx="198" cy="28" r="17" fill="#D8344A" stroke="#fff" strokeWidth="3" />
          <path
            d="M198 19v11M198 36v.5"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}
