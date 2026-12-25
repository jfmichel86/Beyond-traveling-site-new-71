// Concierge panel: open some sections of a closed arrival guide so the guest can change them, until a date.
// POST /api/concierge/reservations/<id>/guide-open  { sections: ["group","meals"], until: "YYYY-MM-DD" } | { close: true }
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, setGuideOpen } from "@/lib/concierge";
import { GUIDE_SECTIONS, mxToday } from "@/lib/arrival";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  let body: { sections?: unknown; until?: unknown; close?: unknown };
  try {
    body = (await req.json()) as typeof body;
    if (!body || typeof body !== "object") throw new Error();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const close = body.close === true;
  const sections = GUIDE_SECTIONS.map((x) => x.key).filter((k) => Array.isArray(body.sections) && body.sections.includes(k));
  const until = typeof body.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.until) ? body.until : "";
  if (!close && (!sections.length || !until || until < mxToday())) return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
  const open = close ? null : { sections, until, at: new Date().toISOString(), by: session.email };
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true, open });
  try {
    const r = await getReservationById(params.id);
    if (!r) return NextResponse.json({ ok: false }, { status: 404 });
    if (open && open.until > r.checkOut) return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
    await setGuideOpen(r.id, open);
    return NextResponse.json({ ok: true, open });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
