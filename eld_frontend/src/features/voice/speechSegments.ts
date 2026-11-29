/** Keep each request below the backend limit without splitting a Unicode character. */
export function splitSpeechText(text: string, maxLength = 260): string[] {
  // Keep combining marks with their preceding character for Indic scripts.
  const characters = Array.from(text.trim().matchAll(/(?:\P{M}\p{M}*|\p{M}+)/gu), (match) => match[0]);
  const segments: string[] = [];
  while (characters.length) {
    // Counting UTF-16 units is conservative for the backend's character limit.
    let end = 0;
    let units = 0;
    while (end < characters.length && units + characters[end].length <= maxLength) {
      units += characters[end].length;
      end++;
    }
    if (!end) throw new Error('Speech segment limit is too small.');
    if (end < characters.length) {
      // Prefer ending on a sentence boundary, while keeping very short
      // sentences together to avoid excessive requests and choppy audio.
      let sentenceEnd = end;
      while (sentenceEnd > Math.floor(end / 2)) {
        if (/[.!?।॥]/u.test(characters[sentenceEnd - 1]) && /\s/u.test(characters[sentenceEnd] || '')) break;
        sentenceEnd--;
      }
      if (sentenceEnd > Math.floor(end / 2)) {
        end = sentenceEnd;
      } else {
      let boundary = end;
      while (boundary > Math.floor(end / 2) && !/\s/.test(characters[boundary - 1])) boundary--;
      if (boundary > Math.floor(end / 2)) end = boundary;
      }
    }
    const segment = characters.splice(0, end).join('').trim();
    if (segment) segments.push(segment);
  }
  return segments;
}
