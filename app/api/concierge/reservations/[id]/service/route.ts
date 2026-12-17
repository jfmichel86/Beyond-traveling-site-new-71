// Concierge "Servicios" view: change the status or notes of ONE service of a rental.
// PATCH /api/concierge/reservations/<id>/service  { key, status?, notes? }
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, saveConciergeData } from "@/lib/concierge";
import { STATUS_ORDER, type ServiceStatus } from "@/lib/conciergeServices";
import { servicesOf } from "@/app/concierge/data";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!getSession()) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true });
  let body: { key?: unknown; status?: unknown; notes?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const key = typeof body.key === "string" ? body.key.slice(0, 80) : "";
  if (!key) return NextResponse.json({ ok: false }, { status: 400 });
  const status = STATUS_ORDER.includes(body.status as ServiceStatus) ? (body.status as ServiceStatus) : undefined;
  const notes = typeof body.notes === "string" ? body.notes.slice(0, 1000) : undefined;
  try {
    const r = await getReservationById(params.id);
    if (!r) return NextResponse.json({ ok: false }, { status: 404 });
    const list = servicesOf(r); // saved services, or built from the guide if the rental was never opened
    if (!list.some((s) => s.key === key)) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    const services = list.map((s) => (s.key === key ? { ...s, ...(status ? { status, guestChangedAt: undefined, guestChangeKind: undefined } : {}), ...(notes !== undefined ? { notes } : {}) } : s));
    await saveConciergeData(r.id, { services, generalNotes: r.generalNotes, addVat: r.addVat });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
