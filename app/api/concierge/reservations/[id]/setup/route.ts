// Concierge panel: what the rental includes (golf cart, meals, cook or chef, menu link, Punta Mita).
// PUT /api/concierge/reservations/<id>/setup  { carts4, carts6, kitchen, breakfast, lunch, dinner, extraMeals, extraMealsMxn, menuUrl, puntaMita }
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, saveSetup } from "@/lib/concierge";
import { CHECK_IN_TIME, CHECK_OUT_TIME, isPartnerBooking, type StaySetup } from "@/lib/arrival";

export const dynamic = "force-dynamic";

function clean(x: Record<string, unknown>): StaySetup | null {
  const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 6 ? v : null);
  const carts4 = count(x.carts4);
  const carts6 = count(x.carts6);
  const kitchen = x.kitchen === "cook" || x.kitchen === "chef" || x.kitchen === "none" ? x.kitchen : null;
  if (carts4 === null || carts6 === null || !kitchen) return null;
  const price = typeof x.extraMealsMxn === "number" && Number.isFinite(x.extraMealsMxn) && x.extraMealsMxn > 0 && x.extraMealsMxn < 1e7 ? Math.round(x.extraMealsMxn) : null;
  const url = typeof x.menuUrl === "string" ? x.menuUrl.trim().slice(0, 500) : "";
  const time = (v: unknown, fallback: string) =>
    typeof v === "string" && /^(1[0-2]|[1-9]):[0-5]\d (am|pm)$/.test(v.trim()) ? v.trim() : fallback;
  if (url && !/^https:\/\//i.test(url)) return null;
  const maps = typeof x.mapsUrl === "string" ? x.mapsUrl.trim().slice(0, 500) : "";
  if (maps && !/^https:\/\//i.test(maps)) return null;
  return {
    configured: true,
    carts4,
    carts6,
    kitchen,
    breakfast: x.breakfast === true,
    lunch: x.lunch === true,
    dinner: x.dinner === true,
    extraMeals: x.extraMeals === true,
    extraMealsMxn: price,
    menuUrl: url,
    puntaMita: x.puntaMita !== false,
    checkInTime: time(x.checkInTime, CHECK_IN_TIME),
    checkOutTime: time(x.checkOutTime, CHECK_OUT_TIME),
    address: typeof x.address === "string" ? x.address.trim().replace(/\s+/g, " ").slice(0, 300) : "",
    mapsUrl: maps,
    emergencyName: typeof x.emergencyName === "string" ? x.emergencyName.trim().replace(/\s+/g, " ").slice(0, 80) : "",
    emergencyPhone: typeof x.emergencyPhone === "string" ? x.emergencyPhone.trim().replace(/[^\d+()\- ]/g, "").slice(0, 30) : "",
  };
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse((await req.text()).slice(0, 5000));
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const setup = body && typeof body === "object" ? clean(body) : null;
  if (!setup) return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
  try {
    const r = await getReservationById(params.id);
    if (!r) return NextResponse.json({ ok: false }, { status: 404 });
    // Properties we don't manage: the arrival email needs the real address and Maps link
    if (isPartnerBooking(r.id) && (!setup.address || !setup.mapsUrl))
      return NextResponse.json({ ok: false, error: "address-required" }, { status: 400 });
    await saveSetup(params.id, setup, r.villa, session.email);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
