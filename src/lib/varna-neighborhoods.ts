import type { DeliveryZone } from "@/lib/types";

// Common neighborhood names, including residential complexes and local areas.
// Delivery availability and prices always come from the configured zones.
export const VARNA_NEIGHBORHOODS = [
  "Център", "Гръцка махала", "Червен площад", "Морска градина",
  "Чайка", "Бриз", "Левски", "Васил Левски", "Тракия", "Изгрев",
  "Цветен квартал", "Виница", "Траката", "Евксиноград",
  "Младост", "Възраждане", "Трошево", "Свети Иван Рилски", "26 микрорайон",
  "Пчелина", "Кочмар", "Планова", "Сълзица",
  "Владислав Варненчик", "Кайсиева градина", "Максуда",
  "Победа", "Христо Ботев", "Автогара", "Западна промишлена зона",
  "Аспарухово", "Галата", "Карантината", "Звездица",
  "Свети Никола", "Ален мак", "Червенка",
] as const;

export function neighborhoodKey(name: string): string {
  const key = name.trim().toLocaleLowerCase("bg-BG")
    .replace(/^(?:квартал|жилищен комплекс|кв\.?|ж\.?\s*к\.?)(?:\s+|$)/u, "")
    .replace(/[\s-]+/g, " ").trim();
  const aliases: Record<string, string> = {
    "владиславово": "владислав варненчик",
    "св. никола": "свети никола",
    "св никола": "свети никола",
    "св. иван рилски": "свети иван рилски",
    "св иван рилски": "свети иван рилски",
    "левски": "васил левски",
  };
  return aliases[key] ?? key;
}

export function neighborhoodOptions(zones: DeliveryZone[]): { name: string; zone: DeliveryZone | null }[] {
  const options: { name: string; zone: DeliveryZone | null }[] = zones.map((zone) => ({ name: zone.name, zone }));
  for (const name of VARNA_NEIGHBORHOODS) {
    const key = neighborhoodKey(name);
    if (!options.some((option) => neighborhoodKey(option.name) === key)) options.push({ name, zone: null });
  }
  return options.sort((a, b) => a.name.localeCompare(b.name, "bg"));
}

export function findNeighborhoodZone(name: string, zones: DeliveryZone[]): DeliveryZone | undefined {
  const key = neighborhoodKey(name);
  return key ? zones.find((zone) => zone.name.trim().toLowerCase() === name.trim().toLowerCase())
    ?? zones.find((zone) => neighborhoodKey(zone.name) === key) : undefined;
}

// Only neighborhoods currently missing an active delivery zone need defaults.
export function missingNeighborhoodZones(zones: DeliveryZone[]): { name: string; existingId: number | null }[] {
  const active = zones.filter((zone) => zone.active);
  return neighborhoodOptions(active)
    .filter((option) => !option.zone)
    .map(({ name }) => ({ name, existingId: findNeighborhoodZone(name, zones)?.id ?? null }));
}
