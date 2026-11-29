# ElderShield bug and flow plan

This plan reflects a code review and local tests. It is not proof that every defect has been found. ELD ticket numbers refer to the existing defect reports. Use synthetic data for testing; do not put credentials or personal records in tickets.

## Current implementation work

| Area | Change in this working tree | Still needs verification |
| --- | --- | --- |
| Scam advice | Narrowly avoids classifying standalone English advice such as “Never share your OTP” as an attack (ELD-B7). Additional context still follows the safety rules. | Multilingual false positives and false negatives, negation, malicious quotations and representative real-world examples. Never treat an uncertain result as verified safe. |
| Medicine routine | Queries MongoDB by the requested local day rather than taking the first 100 records; combines temporary fallback records. | Real MongoDB integration, degraded/recovered database scenarios, same-slot medicine semantics and accessibility. |
| Local dates | Routine and check-in reads accept an IANA timezone; the web client sends the device timezone. Local day boundaries account for daylight saving. API callers that omit the timezone retain UTC behavior. | Test with real browser settings, all supported deployment environments and AI tool calls. Windows installations need the `tzdata` dependency in requirements. |
| Reminders | A due-reminders endpoint finds older due items independently of the newest-notes limit; dismissal keys include the reminder time. | Test in a real browser across edits, multiple reminders and page reloads. Reminders work only while the app is open; no background delivery. |
| Safety labels | The 1930 button is labeled as a cybercrime line in six languages; home copy no longer claims continuous protection or certain detection. | Native-speaker and accessibility review of all safety copy, including legacy screens and medical emergency guidance. |
| Documentation | README distinguishes configuration from verified startup, family preview from delivery, and in-memory mode from durable storage. | Verify repository visibility, demo video, PDF and clean container launch before making submission claims. |
| Previously changed chat/voice | The working tree includes no-history handling, bounded audio input, voice fallback and chat synchronization work. | Full desktop/mobile browser testing with real microphones, speakers, permissions and service failures. |

## Priority 0 — make the demo reliable and safe

1. **Clean startup:** Start Docker Desktop, build from a clean clone without `.env` or provider keys, open port 3000, run a text check, create a note and restart. Record the exact results. Compose configuration parsing alone does not prove startup.
2. **Privacy boundary (ELD-B9):** Decide whether this is a local-only demonstration or a public service. The prototype has no authentication and uses shared records. Before public deployment, implement authentication, authorization and isolated storage; use only synthetic data until then.
3. **Persistence and recovery (ELD-B3 and related repositories):** Replace silent, mixed MongoDB/memory writes with an explicit durable local store or clear failure state. Design migration and reconciliation; verify create/read/update/delete across database failure, recovery and process restart. Current fallback data can disappear at restart.
4. **Safety correctness (ELD-B7):** Build a labeled, multilingual dataset of benign advice, actual requests, threats, negations and ambiguous cases. Measure false positives and false negatives; review results with native speakers. Protect against invented evidence and unsupported certainty.
5. **Remove misleading claims:** Audit every screen, translated string, README and demo. Family alerts are preview-only; check-ins do not notify anyone; appointments are records rather than bookings; medicine schedule creation and screenshot OCR are not implemented.

## Priority 1 — complete and verify user flows

1. **Voice and chat:** Test typed and spoken turns, short and long audio, stop/cancel, blocked playback, provider timeout, six language selections, and slow/offline connections. Verify that a provisional transcript is updated once and the assistant response appears with speech or a clear fallback.
2. **Reminders and notes (ELD-B6, B14):** Test create/edit/delete, changed reminder times, multiple overdue items, more than 100 notes, completed tasks and reconnect. Decide how dismissal should persist across browser refresh. Add pagination or bounded server queries if the data volume grows.
3. **Care and local time (ELD-B5, B8):** Verify midnight transitions, daylight saving, timezones, 100+ historical intakes, concurrent check-ins and database outages. Decide how to track multiple medicines in one slot without marking unrelated medicines taken.
4. **Trusted contacts:** Test phone links, international numbers, consent and preview-only wording on mobile and desktop. Do not claim delivery without an implemented and confirmed delivery mechanism.
5. **Accessibility and responsiveness:** Test keyboard navigation, focus handling, screen readers, contrast, larger text, reduced motion, desktop and mobile widths. Review six translations with native speakers.
6. **Error recovery:** Display actionable save and connection errors, avoid silent success after failed writes and prevent a stale cached read from hiding a fresh update.

## Priority 2 — finale capabilities, if time permits

- Implement medicine schedule creation and editing with clinician-safe wording and user confirmation.
- Design reliable reminders, consented family delivery and delivery status only after privacy, permissions and operating costs are understood.
- Add OCR only after implementing image processing, consent, privacy boundaries and tests; the current screenshot upload is disabled.
- Add secure backup, multi-user isolation, authorization, auditability and a data-retention policy before handling real health or contact data.

## Verification checklist

- Run backend tests with provider and database environment variables blank; run frontend tests and production build.
- Exercise the same flows with test doubles for provider failures and with a configured test provider, without logging credentials or real conversations.
- Test MongoDB integration and fallback recovery, not just in-memory and mocked paths.
- Use fresh browser sessions to check mobile/desktop layouts, language switching, voice permission and autoplay failure.
- Verify the public repository, prepare the three-minute-or-less video, and export the text-readable pitch deck PDF.
- Record evidence in ELD and resolve tickets only after their fixes and applicable end-to-end checks have passed.
