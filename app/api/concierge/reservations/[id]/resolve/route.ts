// "Marcar como resuelto": the guest's emails up to now are handled. Saves who (panel sign-in) and when.
// The daily "Resumen de huéspedes" ignores that guest's emails from before this moment.
// POST /api/concierge/reservations/<id>/resolve
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, markFollowupResolved } from "@/lib/concierge";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  const by = (session.name || session.email.split("@")[0]).split(/\s+/)[0];
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true, item: { at: new Date().toISOString(), by, email: session.email } });
  try {
    const r = await getReservationById(params.id);
    if (!r) return NextResponse.json({ ok: false }, { status: 404 });
    const item = await markFollowupResolved(r.id, by, session.email);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
