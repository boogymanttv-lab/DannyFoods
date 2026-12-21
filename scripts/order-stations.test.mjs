import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/order-stations.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { orderMatchesStation } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const matches = (items, station) => orderMatchesStation(JSON.stringify(items), station);

test("pizza and other orders notify only their own stations", () => {
  assert.equal(matches([{ is_pizza: true }], "pizza"), true);
  assert.equal(matches([{ is_pizza: true }], "other"), false);
  assert.equal(matches([{ is_pizza: false }], "pizza"), false);
  assert.equal(matches([{ is_pizza: false }], "other"), true);
});

test("mixed orders and combos reach both stations", () => {
  for (const items of [
    [{ is_pizza: true }, { is_pizza: false }],
    [{ is_pizza: false, components: [{ is_pizza: true }, { is_pizza: false }] }],
  ]) {
    assert.equal(matches(items, "pizza"), true);
    assert.equal(matches(items, "other"), true);
  }
  assert.equal(matches([{ is_pizza: false, components: [{ is_pizza: true }] }], "other"), false);
});

test("invalid order data never alerts restricted stations", () => {
  assert.equal(orderMatchesStation("invalid", "pizza"), false);
  assert.equal(orderMatchesStation("null", "other"), false);
});
