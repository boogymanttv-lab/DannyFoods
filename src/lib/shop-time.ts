export const SHOP_TZ = "Europe/Sofia";

const clockFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SHOP_TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
});
const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// Database timestamps without an offset are stored in UTC. Preserve explicit offsets.
export function parseUtcTimestamp(value: string): Date {
  const normalized = value.trim().replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return new Date(normalized + "T00:00:00Z");
  return new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : normalized + "Z");
}

export function shopClock(date: Date): { dateKey: string; minutes: number; weekday: number } {
  const parts: Record<string, string> = {};
  for (const part of clockFormatter.formatToParts(date)) parts[part.type] = part.value;
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    weekday: weekdays[parts.weekday] ?? 0,
  };
}

// Calendar arithmetic on a date key, independent of the host timezone.
export function addShopDays(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

// Convert a Sofia wall time to an instant. Reject DST gaps; choose the first
// occurrence during the autumn overlap.
export function shopWallTime(date: string, time: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const clock = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match || !clock) return null;
  const [, y, m, d] = match.map(Number);
  const [, h, min] = clock.map(Number);
  if (h > 23 || min > 59 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const wall = Date.UTC(y, m - 1, d, h, min);
  const candidates = new Set<number>();
  for (const shift of [-36, 0, 36]) {
    const sample = wall + shift * 3600000;
    const local = shopClock(new Date(sample));
    const [sy, sm, sd] = local.dateKey.split("-").map(Number);
    const offset = Date.UTC(sy, sm - 1, sd, 0, local.minutes) - sample;
    const candidate = wall - offset;
    const check = shopClock(new Date(candidate));
    if (check.dateKey === date && check.minutes === h * 60 + min) candidates.add(candidate);
  }
  return candidates.size ? Math.min(...candidates) : null;
}

export function formatShopTimestamp(
  value: string,
  locale: "bg" | "en" = "bg",
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }
): string {
  const date = parseUtcTimestamp(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "bg-BG", {
    ...options,
    timeZone: SHOP_TZ,
    ...(options.hour ? { hourCycle: "h23" } : {}),
  }).format(date);
}
