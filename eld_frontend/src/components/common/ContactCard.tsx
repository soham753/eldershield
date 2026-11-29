import { CheckCircle2, PauseCircle } from 'lucide-react';
import { formatContactDisplayName, STRINGS, translateRelationship } from '../../i18n';
import type { LanguageCode, TrustedContact } from '../../types/api';

interface ContactCardProps {
  contact: TrustedContact;
  language: LanguageCode;
  isActive?: boolean;
  onToggleActive?: (contactId: string) => void;
}

export function ContactCard({
  contact,
  language,
  isActive = true,
  onToggleActive,
}: ContactCardProps) {
  const t = STRINGS[language];
  const localizedRel = translateRelationship(contact.relationship, language);
  const displayName = formatContactDisplayName(contact.display_name, language);

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E3DDD2] bg-white p-4 lg:p-5 shadow-soft">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E6F4EE] text-xl font-bold text-[#0B6B4F]">
          {displayName.charAt(0)}
        </div>
        <div className="min-w-0">
          <div className="text-lg font-bold text-[#12263A] truncate">
            {displayName}
          </div>
          <div className="text-sm text-[#4A5B6C] truncate">
            {localizedRel ? `${localizedRel} · ` : ''}
            {contact.masked_contact}
          </div>
        </div>
      </div>

      {onToggleActive ? (
        <button
          type="button"
          onClick={() => onToggleActive(contact.id)}
          aria-pressed={isActive}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-bold transition ${
            isActive
              ? 'border-[#A6F4C5] bg-[#E7F6EC] text-[#067647]'
              : 'border-[#E3DDD2] bg-[#F5EFE6] text-[#4A5B6C]'
          }`}
        >
          {isActive ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <PauseCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{isActive ? t.guardianActive : t.guardianPaused}</span>
        </button>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#A6F4C5] bg-[#E7F6EC] px-3 py-1 text-sm font-bold text-[#067647]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{t.guardianActive}</span>
        </span>
      )}
    </div>
  );
}
