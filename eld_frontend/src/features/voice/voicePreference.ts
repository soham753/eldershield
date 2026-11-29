export type VoiceVariant = 'default' | 'alternate';

let sessionChoice: VoiceVariant | undefined;

export function getVoiceVariant(): VoiceVariant {
  if (sessionChoice) return sessionChoice;
  try { return localStorage.getItem('eldershield_voice_variant') === 'alternate' ? 'alternate' : 'default'; }
  catch { return 'default'; }
}

export function saveVoiceVariant(variant: VoiceVariant): void {
  sessionChoice = variant;
  try { localStorage.setItem('eldershield_voice_variant', variant); } catch { /* Session choice remains available. */ }
}
