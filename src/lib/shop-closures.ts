import { shopClock, addShopDays } from "@/lib/shop-time";

export function isClosureDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseClosureDates(value: string | undefined | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? [...new Set(parsed.filter(isClosureDate))].sort() : [];
  } catch {
    return [];
  }
}

export function isShopClosedOnDate(date: Date, closedDates: readonly string[]): boolean {
  return closedDates.includes(shopClock(date).dateKey);
}

export function nextOpenDate(key: string, closedDates: readonly string[]): string {
  const closed = new Set(closedDates);
  while (closed.has(key)) key = addShopDays(key, 1);
  return key;
}
