/**
 * Format an ISO timestamp to locale time string.
 * Falls back to raw string if unparseable.
 */
export function timeOf(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString();
}
