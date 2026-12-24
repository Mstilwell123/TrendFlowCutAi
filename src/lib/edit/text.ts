const FILLER_WORDS = new Set([
  "um",
  "uh",
  "er",
  "ah",
  "hmm",
  "mm",
  "uhm",
  "erm",
  "uhh",
  "umm",
  "eh",
]);

export function normalizeWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9']/g, "")
    .replace(/^'+|'+$/g, "");
}

export function isFillerWord(text: string): boolean {
  return FILLER_WORDS.has(normalizeWord(text));
}

export function tokenize(text: string): string[] {
  return text
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundTime(value: number): number {
  return Math.round(value * 1000) / 1000;
}
