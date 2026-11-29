import { CheckCircle2, PauseCircle, PhoneCall } from 'lucide-react';
import { formatContactDisplayName, STRINGS, translateRelationship } from '../../i18n';
import type { LanguageCode, TrustedContact } from '../../types/api';
import { GlassCard } from '../common/GlassCard';

export interface FamilyProfileProps {
  contact: TrustedContact;
  language: LanguageCode;
  isActive?: boolean;
  isPrimary?: boolean;
  onToggleActive?: (contactId: string) => void;
}

const AVATAR_GRADIENTS = [
  'from-[#087A5B] to-[#64DCCB]',
  'from-[#142B3D] to-[#087A5B]',
  'from-[#D4A03E] to-[#F2CF83]',
];

export function FamilyProfile({
  contact,
  language,
  isActive = true,
  isPrimary = false,
  onToggleActive,
}: FamilyProfileProps) {
  const t = STRINGS[language];
  const localizedRel = translateRelationship(contact.relationship, language);
  const displayName = formatContactDisplayName(contact.display_name, language);
  const gradIdx = displayName.charCodeAt(0) % AVATAR_GRADIENTS.length;

  return (
    <GlassCard
      variant={isPrimary && isActive ? 'mint' : 'default'}
      interactive
      padding="sm"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Friendly Profile Illustration Avatar */}
        <div
          className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${AVATAR_GRADIENTS[gradIdx]} text-xl font-extrabold text-white shadow-sm`}
        >
          <span>{displayName.charAt(0).toUpperCase()}</span>
          {isActive && (
            <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-[#64DCCB] ring-2 ring-white" />
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-extrabold text-[#142B3D] truncate">
              {displayName}
            </h3>
            {localizedRel && (
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-bold text-[#087A5B] border border-white">
                {localizedRel}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-[#142B3D]/65 truncate">
            {contact.masked_contact}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        <a
          href={contact.contact_value ? `tel:${contact.contact_value}` : '#'}
          aria-label={`Call ${displayName}`}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/80 border border-white text-[#087A5B] hover:bg-[#087A5B] hover:text-white transition"
        >
          <PhoneCall className="h-4 w-4" />
        </a>

        {onToggleActive && (
          <button
            type="button"
            onClick={() => onToggleActive(contact.id)}
            aria-pressed={isActive}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold transition ${
              isActive
                ? 'border-[#64DCCB]/70 bg-[#E1F8F1] text-[#087A5B]'
                : 'border-white/75 bg-white/60 text-[#142B3D]/65'
            }`}
          >
            {isActive ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <PauseCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{isActive ? t.guardianActive : t.guardianPaused}</span>
          </button>
        )}
      </div>
    </GlassCard>
  );
}
