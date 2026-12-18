/** Shows "Ada L." instead of a full name, so public reviews do not expose people's identities. */
export function maskName(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Kova member';
  const first = parts[0]!;
  const last = parts.length > 1 ? parts[parts.length - 1]! : '';
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first;
}

/** Average rounded to one decimal, or null when there are no reviews. */
export function roundRating(total: number, count: number): number | null {
  if (count === 0) return null;
  return Math.round((total / count) * 10) / 10;
}
