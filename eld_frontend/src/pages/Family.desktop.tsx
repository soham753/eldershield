import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  HeartPulse,
  Phone,
  PhoneCall,
  Plus,
  Smile,
  X,
} from 'lucide-react';
import {
  formatTemplate,
  STRINGS,
  translateCategory,
  translateRelationship,
} from '../i18n';
import {
  fetchAppointments,
  fetchCheckInStatus,
  fetchDailyRoutine,
} from '../services/api';
import type {
  DailyRoutineResponse,
  DoctorAppointment,
  LanguageCode,
  TrustedContact,
  WellnessCheckInStatus,
} from '../types/api';

export interface FamilyPageProps {
  language: LanguageCode;
  elderName: string;
  contacts: TrustedContact[];
  storageAvailable?: boolean;
  voiceAutoRead?: boolean;
  onAddContact: (contact: {
    display_name: string;
    relationship: string;
    contact_value: string;
  }) => Promise<void>;
}

export function FamilyDesktop({
  language,
  elderName,
  contacts,
  storageAvailable = true,
  voiceAutoRead = true,
  onAddContact,
}: FamilyPageProps) {
  const t = STRINGS[language];
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Son');
  const [phone, setPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Alert settings local toggles
  const [tellDangerous, setTellDangerous] = useState(true);
  const [tellSuspicious, setTellSuspicious] = useState(false);
  const [speakAuto, setSpeakAuto] = useState(voiceAutoRead);
  const [tellMissedCheckIn, setTellMissedCheckIn] = useState(true);

  useEffect(() => {
    setSpeakAuto(voiceAutoRead);
  }, [voiceAutoRead]);

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal]);

  // Wellness & Routine Telemetry
  const [dailyRoutine, setDailyRoutine] = useState<DailyRoutineResponse | null>(null);
  const [checkInStatus, setCheckInStatus] = useState<WellnessCheckInStatus | null>(null);
  const [nextAppt, setNextAppt] = useState<DoctorAppointment | null>(null);

  useEffect(() => {
    fetchDailyRoutine().then(setDailyRoutine).catch(() => {});
    fetchCheckInStatus().then(setCheckInStatus).catch(() => {});
    fetchAppointments('default_elder', true).then((items) => {
      setNextAppt(items.length > 0 ? items[0] : null);
    }).catch(() => {});
  }, [storageAvailable]);

  const primaryContact = contacts[0] || null;
  const primaryName = primaryContact
    ? primaryContact.display_name.split(' ')[0]
    : t.relationships.Friend;

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || isSaving) return;
    setIsSaving(true);
    try {
      await onAddContact({
        display_name: name.trim(),
        relationship: relation,
        contact_value: phone.trim(),
      });
      setShowAddModal(false);
      setName('');
      setPhone('');
    } catch {
      // Keep the modal open and preserve user inputs when save fails.
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {/* Top Header */}
      <div className="top">
        <div>
          <h1>{t.familyTitle}</h1>
          <p>{t.familySubtitlePreview}</p>
        </div>
        <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
          <Phone className="h-5 w-5" />
          <span>{t.emergency1930}</span>
        </a>
      </div>

      {/* 2-Column Grid */}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="grid">
          {/* Trusted Contacts Card */}
          <div className="card">
            <h2>{t.trustedContactsTitle}</h2>

            {contacts.length > 0 ? (
              contacts.map((contact) => {
                const initial = contact.display_name.trim().charAt(0).toUpperCase();
                return (
                  <div key={contact.id} className="person" style={{ marginBottom: '0.9rem' }}>
                    <div className="av">{initial}</div>
                    <div>
                      <b style={{ fontSize: '1.15rem' }}>{contact.display_name}</b>{' '}
                      {contact.relationship && (
                        <span className="tag t-low">
                          {translateRelationship(contact.relationship, language)}
                        </span>
                      )}
                      <div style={{ color: 'var(--mut)' }}>{contact.masked_contact}</div>
                    </div>
                    <a
                      className="b-blue btn"
                      style={{
                        marginLeft: 'auto',
                        width: 'auto',
                        padding: '0.45rem 0.9rem',
                        margin: 0,
                      }}
                      href={`tel:${contact.contact_value}`}
                    >
                      <Phone className="h-4 w-4" />
                      <span>{t.callBtn}</span>
                    </a>
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '1.2rem', textAlign: 'center', color: 'var(--mut)', marginBottom: '0.9rem' }}>
                <p style={{ margin: 0, fontWeight: 500 }}>
                  {t.addContactPrompt}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="btn b-line"
            >
              <Plus className="h-4 w-4" />
              <span>{t.addFamilyMemberBtn}</span>
            </button>
          </div>

          {/* Alert Settings Card */}
          <div className="card">
            <h2>{t.alertSettingsTitle}</h2>
            <p>{t.alertSettingsPreviewNote}</p>
            <fieldset disabled>
            <label className="toggle">
              <span>{t.tellFamilyDangerous}</span>
              <input
                type="checkbox"
                checked={tellDangerous}
                onChange={(e) => setTellDangerous(e.target.checked)}
              />
            </label>
            <label className="toggle">
              <span>{t.tellFamilySuspicious}</span>
              <input
                type="checkbox"
                checked={tellSuspicious}
                onChange={(e) => setTellSuspicious(e.target.checked)}
              />
            </label>
            <label className="toggle">
              <span>{t.speakResultAuto}</span>
              <input
                type="checkbox"
                checked={speakAuto}
                onChange={(e) => setSpeakAuto(e.target.checked)}
              />
            </label>
            <label className="toggle">
              <span>{t.missedCheckInAlert}</span>
              <input
                type="checkbox"
                checked={tellMissedCheckIn}
                onChange={(e) => setTellMissedCheckIn(e.target.checked)}
              />
            </label>
            </fieldset>
          </div>

          {/* Emergency Numbers Card */}
          <div className="card">
            <h2>{t.emergencyNumbersTitle}</h2>
            <div className="row">
              <a className="btn b-red" style={{ flex: 1, margin: 0 }} href="tel:1930">
                <PhoneCall className="h-4 w-4" />
                <span>{t.numCyberHelpline}</span>
              </a>
              <a className="btn b-line" style={{ flex: 1, margin: 0 }} href="tel:112">
                <PhoneCall className="h-4 w-4" />
                <span>{t.numPolice}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right Column: What Family Sees */}
        <div className="card">
          <h2>
            {primaryContact
              ? formatTemplate(t.whatFamilySeesTitle, { name: primaryName })
              : t.whatFamilySeesFallback}
          </h2>
          <p>{t.familyExamplePreviewNote}</p>
          <div className="phone">
            {/* Urgent Scam Alert Notification */}
            <div className="notif">
              <span className="tag t-high">{t.familyAlertPreviewBadge}</span>
              <p style={{ fontWeight: 600, margin: '0.7rem 0' }}>
                {formatTemplate(t.familyAlertPreviewBody, {
                  scamType: translateCategory('digital_arrest', language),
                })}
              </p>
              <button
                type="button"
                className="btn b-blue opacity-75 cursor-default"
                style={{ width: '100%' }}
                disabled
              >
                <Phone className="h-4 w-4" />
                <span>
                  {elderName.trim()
                    ? formatTemplate(t.callContactBtn, { name: elderName.trim() })
                    : t.callFatherBtn}
                </span>
              </button>
            </div>

            {/* Daily Wellness & Health Telemetry for Caregiver */}
            <div className="notif" style={{ background: '#F8FAFC', border: '1px solid var(--line)' }}>
              <div className="flex items-center justify-between mb-2">
                <span className="tag t-low flex items-center gap-1 text-xs">
                  <HeartPulse className="h-3.5 w-3.5" />
                  <span>{t.dailyHealthTelemetryTitle}</span>
                </span>
                <span className="text-xs text-mut font-semibold">{t.todayLabel}</span>
              </div>

              <div className="space-y-2 text-xs">
                {/* Checkin status */}
                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-line">
                  <div className="flex items-center gap-2">
                    <Smile className="h-4 w-4 text-ok" />
                    <b>{t.wellnessCheckInLabel}</b>
                  </div>
                  <span className="text-ok font-bold">
                    {checkInStatus?.checked_in_today ? t.completedOnTime : t.pendingLabel}
                  </span>
                </div>

                {/* Medication Adherence */}
                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-line">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-blue" />
                    <b>{t.medicationsLabel}</b>
                  </div>
                  <span className="font-bold text-ink">
                    {formatTemplate(t.takenOfLabel, {
                      done: String(dailyRoutine?.completed_slots ?? 0),
                      total: String(dailyRoutine?.total_slots ?? 0),
                    })}{' '}
                    ({dailyRoutine?.adherence_percentage ?? 0}%)
                  </span>
                </div>

                {/* Upcoming Visit */}
                {nextAppt && (
                  <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-line">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-warn" />
                      <b>{t.doctorVisitLabel}</b>
                    </div>
                    <span className="text-mut font-semibold">
                      {nextAppt.doctor_name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Family Member Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75"
        >
          <div className="card w-full max-w-md p-6 bg-white shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">{t.addFamilyMemberBtn}</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-mut hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-mut mb-1">
                  {t.fullNameLabel}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t.fullNamePlaceholder}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-line p-3 text-sm focus:border-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-mut mb-1">
                  {t.relationshipLabel}
                </label>
                <select
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                  className="w-full rounded-xl border border-line p-3 text-sm focus:border-blue focus:outline-none bg-white"
                >
                  <option value="Son">{t.relationships.Son}</option>
                  <option value="Daughter">{t.relationships.Daughter}</option>
                  <option value="Spouse">{t.relationships.Spouse}</option>
                  <option value="Friend">{t.relationships.Friend}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-mut mb-1">
                  {t.phoneNumberLabel}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 00000 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-line p-3 text-sm focus:border-blue focus:outline-none"
                />
              </div>

              <div className="row mt-2">
                <button
                  type="submit"
                  disabled={isSaving || !name.trim() || !phone.trim()}
                  className="b-blue btn"
                  style={{ flex: 1 }}
                >
                  {isSaving ? t.savingLabel : t.saveMemberBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn b-line"
                  style={{ width: 'auto', margin: 0 }}
                >
                  {t.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
