import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/varna-neighborhoods.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { findNeighborhoodZone, neighborhoodOptions, missingNeighborhoodZones } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);
const zones = [
  { id: 1, name: "Аспарухово", delivery_fee: 3.5, min_order: 20, active: 1, sort_order: 0 },
  { id: 2, name: "Владислав Варненчик", delivery_fee: 4, min_order: 25, active: 1, sort_order: 1 },
];

test("configured zones retain their identity and prices", () => {
  assert.equal(findNeighborhoodZone(" кв. Аспарухово ", zones)?.delivery_fee, 3.5);
  assert.equal(findNeighborhoodZone("Владиславово", zones)?.id, 2);
  assert.equal(findNeighborhoodZone("Непознат квартал", zones), undefined);
  const options = neighborhoodOptions(zones);
  assert.equal(options.find((o) => o.name === "Аспарухово")?.zone?.min_order, 20);
  assert.equal(options.find((o) => o.name === "Център")?.zone, null);
  assert.equal(options.filter((o) => o.zone?.id === 2).length, 1);
});

test("defaults target only missing or inactive neighborhoods", () => {
  const all = [...zones, { id: 3, name: "Център", delivery_fee: 8, min_order: 30, active: 0, sort_order: 2 }];
  const missing = missingNeighborhoodZones(all);
  assert.equal(missing.some((z) => z.name === "Аспарухово"), false);
  assert.deepEqual(missing.find((z) => z.name === "Център"), { name: "Център", existingId: 3 });
  assert.deepEqual(missing.find((z) => z.name === "Галата"), { name: "Галата", existingId: null });
});
