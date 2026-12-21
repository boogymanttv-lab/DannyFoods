import { NextRequest, NextResponse } from "next/server";
import { getSettings, updateSettings } from "@/lib/repos/settings";
import { isClosureDate, parseClosureDates } from "@/lib/shop-closures";

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Невалидни настройки" }, { status: 400 });
  }
  if ("closed_dates_json" in body) {
    try {
      const dates: unknown = JSON.parse(body.closed_dates_json);
      if (!Array.isArray(dates) || !dates.every(isClosureDate)) throw new Error();
      body.closed_dates_json = JSON.stringify(parseClosureDates(body.closed_dates_json));
    } catch {
      return NextResponse.json({ error: "Невалидни дати на затваряне" }, { status: 400 });
    }
  }
  await updateSettings(body);
  return NextResponse.json({ ok: true });
}
