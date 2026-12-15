// Concierge panel: start the guest's arrival guide over (e.g. after a test).
// POST /api/concierge/reservations/<id>/reset
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, resetGuide } from "@/lib/concierge";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true });
  try {
    if (!(await getReservationById(params.id))) return NextResponse.json({ ok: false }, { status: 404 });
    await resetGuide(params.id, session.email);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "reset-failed" }, { status: 500 });
  }
}
