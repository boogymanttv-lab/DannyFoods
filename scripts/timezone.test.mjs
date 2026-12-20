import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function moduleUrl(path, replacements = {}) {
  let source = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const [from, to] of Object.entries(replacements)) source = source.replaceAll(from, to);
  return "data:text/javascript;base64," + Buffer.from(source).toString("base64");
}
const timeUrl = moduleUrl("../src/lib/shop-time.ts");
const time = await import(timeUrl);
const slots = await import(moduleUrl("../src/lib/delivery-slots.ts", { "@/lib/shop-time": timeUrl }));

test("UTC text, ISO and explicit offsets identify the same instant", () => {
  const expected = "2026-12-20T16:30:23.000Z";
  for (const value of ["2026-12-20 16:30:23", "2026-12-20T16:30:23Z", "2026-12-20T18:30:23+02:00", "2026-12-20T16:30:23"]) {
    assert.equal(time.parseUtcTimestamp(value).toISOString(), expected);
    assert.match(time.formatShopTimestamp(value, "en"), /18:30:23/);
  }
});

test("Sofia summer, winter and DST transitions", () => {
  assert.equal(time.shopClock(new Date("2026-07-20T16:30:00Z")).minutes, 19 * 60 + 30);
  assert.equal(time.shopClock(new Date("2026-12-20T22:30:00Z")).dateKey, "2026-12-21");
  assert.equal(time.shopWallTime("2026-03-29", "03:30"), null);
  assert.equal(new Date(time.shopWallTime("2026-10-25", "03:30")).toISOString(), "2026-10-25T00:30:00.000Z");
  assert.equal(new Date(time.shopWallTime("2026-07-20", "18:30")).toISOString(), "2026-07-20T15:30:00.000Z");
  assert.equal(time.shopWallTime("2026-02-30", "12:00"), null);
  assert.equal(time.addShopDays("2026-03-29", 1), "2026-03-30");
});

test("opening, closing and scheduled slots use Sofia time", () => {
  const now = new Date("2026-12-20T16:30:23Z");
  assert.equal(slots.isShopOpenNow(now, "09:00", "19:00"), true);
  assert.equal(slots.isShopOpenNow(now, "09:00", "18:30"), false);
  assert.equal(slots.generateDeliverySlots(now, "09:00", "19:00")[0].time, "18:35");
  const next = slots.generateDeliverySlots(now, "09:00", "18:30")[0];
  assert.deepEqual([next.date, next.time], ["2026-12-21", "09:00"]);
  assert.equal(slots.isValidDeliverySlot("2026-12-21", "09:00", now, "09:00", "18:30"), true);
});
