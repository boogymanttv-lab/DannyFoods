import type { OrderItem } from "@/lib/types";

export type OrderStation = "all" | "pizza" | "other";

export function itemStations(item: OrderItem): { pizza: boolean; other: boolean } {
  const components = item.components;
  // New combo snapshots record each component's station. Older orders retain
  // the original product-level flag.
  if (components?.length && components.every((c) => typeof c.is_pizza === "boolean")) {
    return {
      pizza: components.some((c) => c.is_pizza === true),
      other: components.some((c) => c.is_pizza === false),
    };
  }
  return { pizza: item.is_pizza === true, other: item.is_pizza !== true };
}

export function orderMatchesStation(itemsJson: string, station: OrderStation): boolean {
  if (station === "all") return true;
  try {
    const items: unknown = JSON.parse(itemsJson);
    return Array.isArray(items) && items.some((item: OrderItem) => item && itemStations(item)[station]);
  } catch {
    return false;
  }
}
