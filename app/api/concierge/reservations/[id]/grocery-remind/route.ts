// Concierge panel: remind the guest (or another family of their group) to send their grocery list.
// POST /api/concierge/reservations/<id>/grocery-remind   body (optional): { family: "<key>" }
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById } from "@/lib/concierge";
import { sendFamilyGroceryEmail, sendGroceryReminder } from "@/lib/arrivalReminders";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true });
  const body = (await req.json().catch(() => null)) as { family?: unknown } | null;
  const familyKey = typeof body?.family === "string" ? body.family : "";
  try {
    const r = await getReservationById(params.id);
    if (!r) return NextResponse.json({ ok: false }, { status: 404 });
    if (familyKey) {
      const f = (r.groceryFamilies || []).find((x) => x._key === familyKey);
      if (!f) return NextResponse.json({ ok: false }, { status: 404 });
      if (!/@/.test(f.email || "")) return NextResponse.json({ ok: false, error: "no-email" }, { status: 409 });
      await sendFamilyGroceryEmail(r, f, true, session.email);
      return NextResponse.json({ ok: true });
    }
    if (!(r.answers?.main?.email || r.email)) return NextResponse.json({ ok: false, error: "no-email" }, { status: 409 });
    await sendGroceryReminder(r, session.email);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "send-failed" }, { status: 500 });
  }
}
