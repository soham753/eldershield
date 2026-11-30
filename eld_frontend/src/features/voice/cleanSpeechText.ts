/** Remove visual formatting without stripping letters or combining marks from Indian scripts. */
export function cleanSpeechText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*/gu, '')
    .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '')
    .replace(/[#*_~`>|{}\[\]\\]/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\p{Sc}%\/\s.,!?।॥'’:-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
