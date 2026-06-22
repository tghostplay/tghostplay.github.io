export function formatRelativeTime(ts: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'gerade eben';
  if (diff < hour) return `vor ${Math.floor(diff / minute)} Min.`;
  if (diff < day) return `vor ${Math.floor(diff / hour)} Std.`;
  return `vor ${Math.floor(diff / day)} Tg.`;
}
