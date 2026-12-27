export const SUGGESTED_MOOD_TAGS = [
  'Late Night',
  'Romantic',
  'Heartbreak',
  'Chill',
  'High Energy',
  'Long Drive',
  'Gym',
  'Acoustic',
  'Indie',
  'Feel-Good',
  'Nostalgia',
  'Morning',
  'Rainy Day',
  'Party',
  'Focus',
] as const;

export function parseMoodTags(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(/[,|]/)) {
    const clean = part.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  return result;
}

export function formatMoodTags(tags: string[]): string {
  return parseMoodTags(tags.join(', ')).join(', ');
}

export function collectUniqueMoodTags(playlists: ReadonlyArray<{ mood?: string }>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const playlist of playlists) {
    for (const tag of parseMoodTags(playlist.mood)) {
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(tag);
    }
  }

  return result;
}

export function hasMoodTag(raw: string | undefined, targetTag: string): boolean {
  const key = targetTag.trim().toLowerCase();
  if (!key) return false;
  return parseMoodTags(raw).some((tag) => tag.toLowerCase() === key);
}

export function matchesAnyMoodTag(
  raw: string | undefined,
  selectedTags: readonly string[]
): boolean {
  if (selectedTags.length === 0) return true;
  const playlistKeys = new Set(parseMoodTags(raw).map((tag) => tag.toLowerCase()));
  return selectedTags.some((tag) => playlistKeys.has(tag.trim().toLowerCase()));
}

export function toggleMoodTag(raw: string | undefined, targetTag: string): string {
  const cleanTarget = targetTag.replace(/\s+/g, ' ').trim();
  if (!cleanTarget) return formatMoodTags(parseMoodTags(raw));
  const key = cleanTarget.toLowerCase();
  const current = parseMoodTags(raw);
  const exists = current.some((tag) => tag.toLowerCase() === key);
  const next = exists
    ? current.filter((tag) => tag.toLowerCase() !== key)
    : [...current, cleanTarget];
  return next.join(', ');
}

export function getSuggestedMoodTags(existingTags: readonly string[]): string[] {
  const existingKeys = new Set(existingTags.map((tag) => tag.trim().toLowerCase()));
  return SUGGESTED_MOOD_TAGS.filter((tag) => !existingKeys.has(tag.toLowerCase()));
}
