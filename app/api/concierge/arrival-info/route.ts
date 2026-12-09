// The property's address and Google Maps link for the guest's arrival email.
// Called by the Payment Reminders library (Apps Script) for properties we don't manage.
// GET /api/concierge/arrival-info?id=MR-0001&key=…   (key = ARRIVAL_INFO_KEY in Vercel)
// → { ok, address, maps, puntaMita }  — address/maps empty when the concierge hasn't saved them yet.
import { NextResponse } from "next/server";
import { conciergeReady, getReservationById, getVillaSetup } from "@/lib/concierge";
import { setupOf } from "@/lib/arrival";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = process.env.ARRIVAL_INFO_KEY || "";
  if (!key || url.searchParams.get("key") !== key) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  const id = (url.searchParams.get("id") || "").trim();
  if (!/^[A-Za-z]{2}-\d{1,6}$/.test(id)) return NextResponse.json({ ok: false, error: "bad-id" }, { status: 400 });
  try {
    const r = await getReservationById(`booking-${id}`);
    if (!r) return NextResponse.json({ ok: true, address: "", maps: "", puntaMita: true });
    let s = setupOf(r);
    // Booking not set up yet: use what was saved for the same property
    if (!s.address || !s.mapsUrl) {
      const remembered = await getVillaSetup(r.villa).catch(() => null);
      if (remembered?.setup?.address) s = { ...s, address: remembered.setup.address, mapsUrl: remembered.setup.mapsUrl || "" };
    }
    return NextResponse.json({ ok: true, address: s.address || "", maps: s.mapsUrl || "", puntaMita: s.puntaMita !== false });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
