// Fast local backstop for auth actions. Provider limits still apply across instances.
const windows = new Map<string, { until: number; used: number }>();

export function allowAttempt(key: string, limit: number, now = Date.now()) {
  const entry = windows.get(key);
  if (entry && entry.until > now) return ++entry.used <= limit;
  if (windows.size >= 4096) {
    for (const [id, value] of windows) if (value.until <= now) windows.delete(id);
    if (windows.size >= 4096) return false;
  }
  windows.set(key, { used: 1, until: now + 60_000 });
  return true;
}
