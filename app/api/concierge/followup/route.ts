// What's open for each guest, for the daily follow-up summary (Apps Script "Resumen de huéspedes").
// GET /api/concierge/followup?key=…   (key = ARRIVAL_INFO_KEY in Vercel, same as arrival-info)
// → { ok, today, guests: [...] }  guests staying now or arriving in the next 60 days (not archived).
import { NextResponse } from "next/server";
import { conciergeReady, listReservations } from "@/lib/concierge";
import { fmtDate, pendingItems } from "@/lib/arrival";
import { depositOf, includedInRent, needsDeposit } from "@/lib/conciergeServices";
import { groceryDeadline } from "@/lib/arrivalReminders";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DAY = 86400_000;
const mxToday = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY);
// Days and months always capitalized (Sáb 19 de Dic)
const cap = (x: string) => x.replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom|ene|feb|abr|may|jun|jul|ago|sept?|oct|nov|dic|lunes|martes|miércoles|jueves|viernes|sábado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?=[^a-záéíóúñ]|$)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = process.env.ARRIVAL_INFO_KEY || "";
  if (!key || url.searchParams.get("key") !== key) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  try {
    const today = mxToday();
    const list = await listReservations();
    const guests = list
      .filter((r) => !r.archived && r.checkOut >= today && days(today, r.checkIn) <= 60)
      .map((r) => {
        const a = r.answers;
        const live = r.services.filter((s) => !s.guestRemoved && !includedInRent(s));
        const svc = (st: string) =>
          live.filter((s) => s.status === st).map((s) => ({ name: s.name, when: cap(s.when || ""), detail: s.detail || "" }));
        const depositsDue = live
          .filter((s) => needsDeposit(s) && (s.depositStatus === "requested" || s.depositStatus === "accepted"))
          .map((s) => ({ name: s.name, amount: depositOf(s), accepted: s.depositStatus === "accepted" }));
        const open: string[] = [];
        if (!r.submittedAt) open.push(r.draft ? "Guía de llegada empezada pero sin enviar" : "Guía de llegada sin enviar");
        if (r.submittedAt && r.draft && r.draft.updatedAt > r.submittedAt) open.push("Está cambiando su guía (aún sin enviar)");
        for (const p of pendingItems(r, a)) open.push(p === "menu" ? "Menú por elegir" : "Actividades por elegir");
        if (a?.grocery === "yes" && !r.grocery) open.push(`Lista de despensa pendiente (fecha límite ${cap(fmtDate(groceryDeadline(r), true))})`);
        for (const f of r.groceryFamilies || []) if (!f.sentAt) open.push(`Lista de despensa de ${f.name} pendiente`);
        const changed = live.filter((s) => s.guestChangedAt).map((s) => `${s.name}${s.guestChangeKind === "added" ? " (nuevo)" : " (cambió)"}`);
        return {
          id: r.id,
          bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : r.id,
          guest: a?.main?.name || r.guestName,
          villa: r.villa,
          checkIn: r.checkIn,
          checkOut: r.checkOut,
          dates: `${cap(fmtDate(r.checkIn, true))} → ${cap(fmtDate(r.checkOut, true, true))}`,
          daysToArrival: days(today, r.checkIn),
          emails: Array.from(new Set([r.email, a?.main?.email, ...(r.groceryFamilies || []).map((f) => f.email)].map((e) => (e || "").trim().toLowerCase()).filter((e) => /@/.test(e)))),
          panel: `https://www.beyondtravelingmx.com/concierge/${encodeURIComponent(r.id)}`,
          open,
          changed,
          // "Marcar correos como resueltos": emails before this moment don't count as pending
          resolved: (() => { const l = (r.followupResolved || []).slice(-1)[0]; return l ? { at: l.at, by: l.by } : null; })(),
          pending: svc("pending"),
          requested: svc("requested"),
          confirmed: svc("confirmed"),
          depositsDue,
        };
      });
    return NextResponse.json({ ok: true, today, guests });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
