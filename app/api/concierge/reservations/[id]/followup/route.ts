// The panel's "Pendientes por correo": the concierge marks each thing the guest asked.
// POST /api/concierge/reservations/<id>/followup  { action: "resolve" | "wait" | "open" | "undo" | "add", key?, text? }
// <id> = the rental that keeps the guest's list (the first of their stay group). Saves who (panel sign-in) and when.
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, saveFollowup } from "@/lib/concierge";
import { newItem, setStatus, undoStatus, type FollowupItem } from "@/lib/followup";

export const dynamic = "force-dynamic";

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const todayLabel = () => {
  const d = new Date(Date.now() - 6 * 3600_000);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
};

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  const by = (session.name || session.email.split("@")[0]).split(/\s+/)[0];
  const body = (await req.json().catch(() => null)) as { action?: string; key?: string; text?: string; items?: FollowupItem[] } | null;
  const action = body?.action || "";
  if (!["resolve", "wait", "open", "undo", "add"].includes(action)) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    // Local preview (no Sanity): works on the list the page sent, nothing is saved
    const r = conciergeReady() ? await getReservationById(params.id) : null;
    if (conciergeReady() && !r) return NextResponse.json({ ok: false }, { status: 404 });
    let items: FollowupItem[] = r ? r.followupItems || [] : body?.items || [];
    const key = String(body?.key || "");
    if (action === "add") {
      const text = String(body?.text || "").trim();
      if (!text) return NextResponse.json({ ok: false, error: "text" }, { status: 400 });
      items = [...items, newItem(text, todayLabel(), "manual", by)];
    } else if (action === "undo") items = undoStatus(items, key, by);
    else items = setStatus(items, key, action === "resolve" ? "resolved" : action === "wait" ? "waiting" : "open", by);
    if (r) await saveFollowup(r.id, items);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
