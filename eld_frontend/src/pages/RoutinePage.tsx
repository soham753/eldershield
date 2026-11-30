import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  HeartPulse,
  Moon,
  Phone,
  PhoneCall,
  Plus,
  Smile,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  formatTemplate,
  STRINGS,
} from '../i18n';
import {
  createAppointment,
  addScheduledMedicine,
  fetchAppointments,
  fetchCheckInStatus,
  fetchDailyRoutine,
  logMedicineIntake,
  logWellnessCheckIn,
} from '../services/api';
import type {
  DailyRoutineResponse,
  DoctorAppointment,
  LanguageCode,
  MedicineSlot,
  WellnessCheckInStatus,
} from '../types/api';

export interface RoutinePageProps {
  language: LanguageCode;
  elderName?: string;
  storageAvailable?: boolean;
}

function localCalendarDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function RoutinePage({ language, storageAvailable = true }: RoutinePageProps) {
  const t = STRINGS[language];

  const [routine, setRoutine] = useState<DailyRoutineResponse | null>(null);
  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [checkInStatus, setCheckInStatus] = useState<WellnessCheckInStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState('');
  const [medicineName, setMedicineName] = useState('');
  const [medicineSlot, setMedicineSlot] = useState<MedicineSlot>('morning');
  const [savingMedicine, setSavingMedicine] = useState(false);
  const [medicineError, setMedicineError] = useState('');

  // Modal for new appointment
  const [showAddModal, setShowAddModal] = useState(false);
  const [docName, setDocName] = useState('');
  const [docSpecialty, setDocSpecialty] = useState('');
  const [docClinic, setDocClinic] = useState('');
  const [docDate, setDocDate] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [isSavingAppt, setIsSavingAppt] = useState(false);

  // Wellness checkin quick action
  const [checkingIn, setCheckingIn] = useState(false);
  const [alertFamilyOnMissed, setAlertFamilyOnMissed] = useState(true);

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      setLoadError(false);
      try {
        const [r, a, c] = await Promise.all([
          fetchDailyRoutine(),
          fetchAppointments(),
          fetchCheckInStatus(),
        ]);
        if (isMounted) {
          setRoutine(r);
          setAppointments(a);
          setCheckInStatus(c);
        }
      } catch {
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [storageAvailable]);

  const handleToggleSlot = async (slot: MedicineSlot, medicineName: string, isTaken: boolean) => {
    if (isTaken) return; // already taken
    setActionError('');
    try {
      await logMedicineIntake({ medicine_name: medicineName, slot, notes: 'Logged via ElderShield tap' });
      setRoutine(await fetchDailyRoutine());
    } catch {
      setActionError(t.saveMedicineFailed);
    }
  };

  const handleQuickCheckIn = async (mood: string = 'happy') => {
    setCheckingIn(true);
    setActionError('');
    try {
      await logWellnessCheckIn({
        mood,
        reported_physical: 'feeling well',
        alert_family_if_missed: alertFamilyOnMissed,
      });
      const status = await fetchCheckInStatus();
      setCheckInStatus({
        checked_in_today: true,
        last_checkin_time: new Date().toISOString(),
        streak_days: status.streak_days,
        status_message: t.wellnessCheckedIn,
      });
    } catch {
      setActionError(t.checkInFailedError);
    } finally {
      setCheckingIn(false);
    }
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !docDate || isSavingAppt) return;
    const parsedDate = new Date(docDate);
    if (Number.isNaN(parsedDate.getTime())) {
      setActionError(t.invalidReminderDate);
      return;
    }
    setIsSavingAppt(true);
    setActionError('');
    try {
      const appt = await createAppointment({
        doctor_name: docName.trim(),
        specialty: docSpecialty.trim() || undefined,
        clinic_or_hospital: docClinic.trim() || undefined,
        appointment_time: parsedDate.toISOString(),
        phone: docPhone.trim() || undefined,
      });
      setAppointments([appt, ...appointments]);
      setShowAddModal(false);
      setDocName('');
      setDocSpecialty('');
      setDocClinic('');
      setDocDate('');
      setDocPhone('');
    } catch {
      setActionError(t.saveAppointmentFailed);
    } finally {
      setIsSavingAppt(false);
    }
  };

  const getSlotLabel = (slot: MedicineSlot) => {
    switch (slot) {
      case 'morning':
        return t.routineMorning;
      case 'afternoon':
        return t.routineAfternoon;
      case 'evening':
        return t.routineEvening;
      case 'night':
        return t.routineNight;
    }
  };

  const getSlotIcon = (slot: MedicineSlot) => {
    switch (slot) {
      case 'morning':
        return <Sun className="h-6 w-6 text-amber" />;
      case 'afternoon':
        return <Sparkles className="h-6 w-6 text-blue" />;
      case 'evening':
        return <Sunset className="h-6 w-6 text-warn" />;
      case 'night':
        return <Moon className="h-6 w-6 text-[#6F8BFF]" />;
    }
  };

  return (
    <>
      {/* Top Header */}
      <div className="top">
        <div>
          <h1>{t.routineTitle}</h1>
          <p>{t.routineSubtitle}</p>
        </div>
        <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
          <Phone className="h-5 w-5" />
          <span>{t.emergency1930}</span>
        </a>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        {/* Left Column: Medication Schedule */}
        <div className="grid">
          {/* Daily Adherence Bar */}
          <div className="card">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <HeartPulse className="h-5 w-5 text-blue" />
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t.routineAdherence}</h2>
              </div>
              <span className="text-xl font-extrabold text-blue">
                {routine?.adherence_percentage || 0}%
              </span>
            </div>

            <div className="w-full bg-mist rounded-full h-3 overflow-hidden">
              <div
                className="bg-blue h-3 rounded-full transition-all duration-500"
                style={{ width: `${routine?.adherence_percentage || 0}%` }}
              />
            </div>

            <div className="mt-2 text-xs text-mut flex justify-between">
              <span>
                {formatTemplate(t.takenOfLabel, {
                  done: String(routine?.completed_slots ?? 0),
                  total: String(routine?.total_slots ?? 0),
                })}
              </span>
              <span>{routine?.date || localCalendarDate()}</span>
            </div>
            {actionError && (
              <p role="alert" className="text-bad text-xs font-semibold mt-2">
                {actionError}
              </p>
            )}
          </div>

          {/* 4 Daily Slots */}
          <div className="card">
            <h2>{t.routineTitle}</h2>
            <form className="flex flex-col gap-2 mb-4" onSubmit={async (event) => {
              event.preventDefault();
              if (!medicineName.trim() || savingMedicine) return;
              setSavingMedicine(true);
              setMedicineError('');
              try { await addScheduledMedicine(medicineName.trim(), medicineSlot); setMedicineName(''); setRoutine(await fetchDailyRoutine()); }
              catch { setMedicineError(t.saveMedicineFailed); }
              finally { setSavingMedicine(false); }
            }}>
              <label className="font-semibold">{t.medicineNameLabel}<input className="note-field" value={medicineName} onChange={(event) => setMedicineName(event.target.value)} maxLength={120} required /></label>
              <label className="font-semibold">{t.timeOfDayLabel}<select className="note-field" value={medicineSlot} onChange={(event) => setMedicineSlot(event.target.value as MedicineSlot)}><option value="morning">{t.slotMorningShort}</option><option value="afternoon">{t.slotAfternoonShort}</option><option value="evening">{t.slotEveningShort}</option><option value="night">{t.slotNightShort}</option></select></label>
              <button type="submit" className="btn b-line" disabled={savingMedicine}>{savingMedicine ? t.savingLabel : t.saveMedicineBtn}</button>
              {medicineError && <p role="alert" className="text-bad">{medicineError}</p>}
            </form>
            {loading && <p role="status">{t.checkingThinking}</p>}
            {loadError && <p role="alert" className="text-bad">{t.loadRoutineFailed}</p>}
            {!loading && !loadError && routine?.slots.every((slot) => slot.medicines.length === 0) && (
              <p className="routine-empty">{t.noMedicineScheduled}</p>
            )}

            <div className="flex flex-col gap-3">
              {routine?.slots.map((item) => {
                const isTaken = item.is_taken;
                const takenNames = new Set((item.taken_medicines || []).map((name) => name.trim().toLocaleLowerCase()));
                const nextMedicine = item.medicines.find((name) => !takenNames.has(name.trim().toLocaleLowerCase()));
                return (
                  <div
                    key={item.slot}
                    className={`p-4 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isTaken
                        ? 'border-ok/30 bg-okS/40'
                        : 'border-line bg-white hover:bg-[#FAFBFD]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-white border border-line shadow-sm shrink-0">
                        {getSlotIcon(item.slot)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <b className="text-base text-ink">{getSlotLabel(item.slot)}</b>
                          {isTaken && (
                            <span className="tag t-low flex items-center gap-1 text-xs">
                              <Check className="h-3 w-3 stroke-[3]" />
                              {t.alreadyTaken}
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-mut mt-0.5">
                          {item.medicines.join(', ') || t.noMedicineScheduled}
                        </div>
                        {!!item.taken_medicines?.length && !isTaken && <div className="text-sm text-mut">{t.recordedLabel} {item.taken_medicines.join(', ')}</div>}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isTaken || !nextMedicine}
                      onClick={() =>
                        nextMedicine && handleToggleSlot(item.slot, nextMedicine, isTaken)
                      }
                      className={`btn ${
                        isTaken
                          ? 'b-line opacity-70 cursor-default'
                        : item.medicines.length === 0 ? 'b-line opacity-70' : 'b-blue shadow-sm'
                      }`}
                      style={{
                        margin: 0,
                        padding: '0.65rem 1.1rem',
                        fontSize: '0.9rem',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isTaken ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-ok" />
                          <span>{t.alreadyTaken}</span>
                        </>
                      ) : item.medicines.length === 0 ? (
                        <span>{t.noMedicineScheduled}</span>
                      ) : (
                        <>
                          <Check className="h-4 w-4" />
                          <span>{t.markTakenBtn}: {nextMedicine}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Wellness Check-In & Doctor Appointments */}
        <div className="grid">
          {/* Daily Wellness Check-in Card */}
          <div className="card" style={{ background: 'linear-gradient(160deg, #fff, #F0F5FF)', borderColor: '#D3E0FF' }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Smile className="h-5 w-5 text-blue" />
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{t.wellnessCheckInTitle}</h2>
              </div>
              <span className="tag t-low text-xs font-bold">
                {formatTemplate(t.wellnessStreak, { n: String(checkInStatus?.streak_days ?? 0) })}
              </span>
            </div>

            <p className="text-sm text-mut mb-4">
              {checkInStatus?.checked_in_today
                ? t.wellnessCheckedIn
                : t.wellnessCheckInPrompt}
            </p>

            {checkInStatus?.checked_in_today ? (
              <div className="p-3 bg-white border border-ok/30 rounded-xl flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ok text-white shrink-0">
                  <Check className="h-5 w-5 stroke-[3]" />
                </div>
                <div>
                  <b className="text-sm text-ink">{t.wellnessCheckedIn}</b>
                  <div className="text-xs text-mut">
                    {checkInStatus.last_checkin_time
                      ? new Date(checkInStatus.last_checkin_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : t.todayLabel}
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={checkingIn}
                onClick={() => handleQuickCheckIn('happy')}
                className="btn b-blue flex items-center justify-center gap-2"
                style={{ margin: 0 }}
              >
                <Smile className="h-5 w-5" />
                <span>{checkingIn ? '...' : t.wellnessCheckInNow}</span>
              </button>
            )}

            {/* Missed Check-in Alert Consent */}
            <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs text-mut">
              <span>Missed check-in notifications are not available.</span>
              <input
                type="checkbox"
                disabled
                checked={alertFamilyOnMissed}
                onChange={(e) => setAlertFamilyOnMissed(e.target.checked)}
                className="h-4 w-4 text-blue rounded border-line cursor-pointer"
              />
            </div>
          </div>

          {/* Upcoming Doctor Visits */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-ink" />
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{t.nextClinicVisit}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="tag t-low cursor-pointer flex items-center gap-1"
              >
                <Plus className="h-3 w-3 stroke-[3]" />
                <span>{t.addAppointmentBtn}</span>
              </button>
            </div>

            {appointments.length > 0 ? (
              <div className="flex flex-col gap-3">
                {appointments.map((appt) => {
                  const dateStr = new Date(appt.appointment_time).toLocaleDateString([], {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  });
                  const timeStr = new Date(appt.appointment_time).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={appt.id}
                      className="p-3.5 rounded-xl border border-line bg-[#FAFBFD] flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <b className="text-base text-ink">{appt.doctor_name}</b>
                          {appt.specialty && (
                            <div className="text-xs text-mut font-semibold">{appt.specialty}</div>
                          )}
                          {appt.clinic_or_hospital && (
                            <div className="text-xs text-mut mt-0.5">{appt.clinic_or_hospital}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="tag t-medium text-xs font-bold">{dateStr}</span>
                          <div className="text-xs text-mut mt-0.5">{timeStr}</div>
                        </div>
                      </div>

                      {appt.notes && (
                        <p className="text-xs text-mut bg-white p-2 rounded-lg border border-line/60">
                          {appt.notes}
                        </p>
                      )}

                      {appt.phone && (
                        <div className="pt-2 border-t border-line flex items-center justify-between">
                          <a
                            href={`tel:${appt.phone}`}
                            className="btn b-line flex items-center justify-center gap-1.5"
                            style={{ margin: 0, padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                          >
                            <PhoneCall className="h-3.5 w-3.5 text-blue" />
                            <span>{t.callClinicBtn}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--mut)' }}>
                <p style={{ margin: 0 }}>{t.noUpcomingAppointments}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Appointment Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
        >
          <div className="card w-full max-w-md shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="absolute right-4 top-4 text-mut hover:text-ink"
              aria-label={t.closeBtn}
            >
              <X className="h-5 w-5" />
            </button>

            <h2 style={{ fontSize: '1.35rem', marginBottom: '0.4rem' }}>
              {t.addAppointmentBtn}
            </h2>
            <p className="text-xs text-mut mb-4">
              {t.routineSubtitle}
            </p>

            <form onSubmit={handleSaveAppointment} className="flex flex-col gap-3">
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {t.doctorNameLabel}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t.doctorNamePlaceholder}
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="w-full rounded-xl border border-line bg-mist p-2.5 text-sm font-medium text-ink focus:border-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {t.specialtyLabel}
                </label>
                <input
                  type="text"
                  placeholder={t.specialtyPlaceholder}
                  value={docSpecialty}
                  onChange={(e) => setDocSpecialty(e.target.value)}
                  className="w-full rounded-xl border border-line bg-mist p-2.5 text-sm font-medium text-ink focus:border-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {t.clinicLabel}
                </label>
                <input
                  type="text"
                  placeholder={t.clinicPlaceholder}
                  value={docClinic}
                  onChange={(e) => setDocClinic(e.target.value)}
                  className="w-full rounded-xl border border-line bg-mist p-2.5 text-sm font-medium text-ink focus:border-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {t.appointmentTimeLabel}
                </label>
                <input
                  type="datetime-local"
                  required
                  value={docDate}
                  onChange={(e) => setDocDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-mist p-2.5 text-sm font-medium text-ink focus:border-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {t.phoneOneTouchLabel}
                </label>
                <input
                  type="tel"
                  placeholder="+91 00000 00000"
                  value={docPhone}
                  onChange={(e) => setDocPhone(e.target.value)}
                  className="w-full rounded-xl border border-line bg-mist p-2.5 text-sm font-medium text-ink focus:border-blue outline-none"
                />
              </div>

              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn b-line flex-1"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={isSavingAppt}
                  className="btn b-blue flex-1"
                >
                  {isSavingAppt ? t.savingLabel : t.saveAppointmentBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
