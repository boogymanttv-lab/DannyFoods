export type DeliverySlot = {
  date: string;
  time: string;
  label: string;
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export { SHOP_TZ, shopClock } from "@/lib/shop-time";
import { addShopDays, shopClock, shopWallTime } from "@/lib/shop-time";
import { isShopClosedOnDate, nextOpenDate } from "@/lib/shop-closures";

function closingMinutes(closingTime: string): number {
  const m = toMinutes(closingTime);
  return m === 0 ? 24 * 60 : m;
}

export function isShopOpenNow(now: Date, openingTime: string, closingTime: string, closedDates: readonly string[] = []): boolean {
  if (isShopClosedOnDate(now, closedDates)) return false;
  const nowMinutes = shopClock(now).minutes;
  return nowMinutes >= toMinutes(openingTime) && nowMinutes < closingMinutes(closingTime);
}

export function generateDeliverySlots(
  now: Date,
  openingTime: string,
  closingTime: string,
  locale: "bg" | "en" = "bg",
  closedDates: readonly string[] = []
): DeliverySlot[] {
  if (isShopClosedOnDate(now, closedDates)) return [];
  const clock = shopClock(now);
  const nowMinutes = clock.minutes;
  const open = toMinutes(openingTime);
  const close = closingMinutes(closingTime);

  let start = Math.floor(nowMinutes / 5) * 5 + 5;
  let key = clock.dateKey;
  if (start >= close) {
    key = nextOpenDate(addShopDays(clock.dateKey, 1), closedDates);
    start = open;
  } else if (start < open) {
    start = open;
  }

  const isToday = key === clock.dateKey;
  const [year, month, day] = key.split("-");
  const dayLabel = isToday
    ? (locale === "en" ? "Today" : "Днес")
    : key === addShopDays(clock.dateKey, 1)
      ? (locale === "en" ? "Tomorrow" : "Утре")
      : `${day}.${month}.${year}`;

  const slots: DeliverySlot[] = [];
  for (let t = start; t < close; t += 5) {
    const time = formatMinutes(t);
    const instant = shopWallTime(key, time);
    if (instant === null || instant <= now.getTime()) continue;
    slots.push({ date: key, time, label: locale === "en" ? `${dayLabel}, ${time}` : `${dayLabel}, ${time} ч.` });
  }
  return slots;
}

export function isValidDeliverySlot(
  date: string,
  time: string,
  now: Date,
  openingTime: string,
  closingTime: string,
  closedDates: readonly string[] = []
): boolean {
  return generateDeliverySlots(now, openingTime, closingTime, "bg", closedDates).some(
    (s) => s.date === date && s.time === time
  );
}

export function formatRequestedTime(value: string, locale: "bg" | "en" = "bg"): string {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/.exec(value);
  if (!match) return value;
  const [, y, m, d, time] = match;
  return locale === "en" ? `${d}.${m}.${y}, ${time}` : `${d}.${m}.${y}, ${time} ч.`;
}
