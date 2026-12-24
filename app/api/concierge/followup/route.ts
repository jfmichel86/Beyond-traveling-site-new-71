// The daily "Resumen de huéspedes" (Apps Script) reads and updates each guest's follow-up here.
// Key = ARRIVAL_INFO_KEY in Vercel (same as arrival-info).
// GET  /api/concierge/followup?key=…  → { ok, today, groups: [...] }
//      one group per guest stay (rentals of the same guest with overlapping dates go together),
//      staying now or arriving in the next 60 days (not archived), with their pending emails list.
// POST /api/concierge/followup?key=…  { id, add: [{ text, askedOn, until? }], resolve: [{ key, reason }], processedAt }
//      new things the guest asked by email, items no longer pending (reason: contestado | ya_no | panel), and up to when emails were read.
import { NextResponse } from "next/server";
import { conciergeReady, getReservationById, listReservations, saveFollowup, type PanelReservation } from "@/lib/concierge";
import { fmtDate, openDishes, pendingItems } from "@/lib/arrival";
import { openChoices } from "@/lib/dishChoices";
import { MENU_ES } from "@/lib/villaDiningMenu";
import { depositOf, includedInRent, needsDeposit, nextDate } from "@/lib/conciergeServices";
import { groceryDeadline } from "@/lib/arrivalReminders";
import { newItem, setStatus, stayGroups } from "@/lib/followup";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DAY = 86400_000;
const mxToday = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY);
// Days and months always capitalized (Sáb 19 de Dic)
const cap = (x: string) => x.replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom|ene|feb|abr|may|jun|jul|ago|sept?|oct|nov|dic)(?=[^a-záéíóúñ]|$)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));
const short = (v: string) => v.split(" - ")[0];
const authorized = (req: Request) => {
  const key = process.env.ARRIVAL_INFO_KEY || "";
  return !!key && new URL(req.url).searchParams.get("key") === key;
};

function statusOf(r: PanelReservation, prefix: string, today: string) {
  const a = r.answers;
  const live = r.services.filter((s) => !s.guestRemoved && !includedInRent(s) && (s.name || "").trim());
  // A one-day service for a day that already passed is left out (ranges like a golf cart run through the stay)
  const past = (s: (typeof live)[number]) => !!s.sortDate && nextDate(s, today, r.checkOut) < today && !/→/.test(s.when || "");
  const svc = (st: string) => live.filter((s) => s.status === st && !(st === "pending" && past(s))).map((s) => ({ name: prefix + s.name, when: cap(s.when || ""), detail: s.detail || "" }));
  const open: string[] = [];
  if (!r.submittedAt) open.push(r.draft ? "Guía de llegada empezada pero sin enviar" : "Guía de llegada sin enviar");
  if (r.submittedAt && r.draft && r.draft.updatedAt > r.submittedAt) open.push("Está cambiando su guía (aún sin enviar)");
  for (const p of pendingItems(r, a)) open.push(p === "menu" ? "Menú por elegir" : "Actividades por elegir");
  // Dishes with an option not chosen (eggs or chicken…): one line per dish, with its days
  if (r.submittedAt) {
    const byDish = new Map<string, string[]>();
    for (const x of openDishes(r, a).filter((y) => y.date >= today)) {
      const opts = openChoices(x.pick).map((g) => g.options.map((o) => o.es).join(" / ")).join("; ");
      const k = `${MENU_ES[x.pick.dish]?.t || x.pick.dish}: ${opts}`;
      const hit = byDish.get(k) || [];
      const d = cap(fmtDate(x.date, true));
      if (!hit.includes(d)) hit.push(d);
      byDish.set(k, hit);
    }
    for (const [k, v] of Array.from(byDish)) open.push(`Preguntar al huésped · ${k} (${v.join(", ")})`);
  }
  if (a?.grocery === "yes" && !r.grocery) open.push(`Lista de despensa pendiente (fecha límite ${cap(fmtDate(groceryDeadline(r), true))})`);
  for (const f of r.groceryFamilies || []) if (!f.sentAt) open.push(`Lista de despensa de ${f.name} pendiente`);
  return {
    open: open.map((x) => prefix + x),
    changed: live.filter((s) => s.guestChangedAt).map((s) => `${prefix}${s.name}${s.guestChangeKind === "added" ? " (nuevo)" : " (cambió)"}`),
    pending: svc("pending"),
    requested: svc("requested"),
    confirmed: svc("confirmed"),
    depositsDue: live
      .filter((s) => needsDeposit(s) && (s.depositStatus === "requested" || s.depositStatus === "accepted"))
      .map((s) => ({ name: prefix + s.name, amount: depositOf(s), accepted: s.depositStatus === "accepted" })),
  };
}

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  try {
    const today = mxToday();
    const list = await listReservations();
    const groups = stayGroups(list)
      .filter((G) => G.some((r) => r.checkOut >= today) && days(today, G[0].checkIn) <= 60)
      .map((G) => {
        const first = G[0];
        const many = G.length > 1;
        const parts = G.map((r) => statusOf(r, many ? `${short(r.villa)} · ` : "", today));
        const lastOut = G.map((r) => r.checkOut).sort().slice(-1)[0];
        const join = <K extends keyof ReturnType<typeof statusOf>>(k: K) => parts.flatMap((p) => p[k] as unknown[]) as ReturnType<typeof statusOf>[K];
        const villas = Array.from(new Set(G.map((r) => r.villa)));
        const dates = (r: PanelReservation) => `${cap(fmtDate(r.checkIn, true))} → ${cap(fmtDate(r.checkOut, true, true))}`;
        return {
          id: first.id,
          guest: first.answers?.main?.name || first.guestName,
          villa: villas.join(" + "),
          dates: G.every((r) => dates(r) === dates(first)) ? dates(first) : G.map((r) => `${short(r.villa)}: ${dates(r)}`).join(" · "),
          checkIn: first.checkIn,
          daysToArrival: days(today, first.checkIn),
          checkOut: lastOut,
          daysToCheckout: days(today, lastOut),
          emails: Array.from(new Set(G.flatMap((r) => [r.email, r.answers?.main?.email, ...(r.groceryFamilies || []).map((f) => f.email)]).map((e) => (e || "").trim().toLowerCase()).filter((e) => /@/.test(e)))),
          panels: G.map((r) => ({ villa: short(r.villa), url: `https://www.beyondtravelingmx.com/concierge/${encodeURIComponent(r.id)}` })),
          open: join("open"),
          changed: join("changed"),
          pending: join("pending"),
          requested: join("requested"),
          confirmed: join("confirmed"),
          depositsDue: join("depositsDue"),
          // The guest's pending emails (kept on the first rental of the group)
          items: first.followupItems || [],
          processedAt: first.followupProcessedAt || "",
        };
      });
    return NextResponse.json({ ok: true, today, groups });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  try {
    const body = (await req.json().catch(() => null)) as { id?: string; add?: { text?: string; askedOn?: string; until?: string }[]; resolve?: { key?: string; reason?: string }[]; processedAt?: string } | null;
    if (!body?.id) return NextResponse.json({ ok: false, error: "id" }, { status: 400 });
    const r = await getReservationById(body.id);
    if (!r) return NextResponse.json({ ok: false }, { status: 404 });
    let items = r.followupItems || [];
    // Resolved by the daily email review: answered by email, the guest no longer needs it, or confirmed in the panel.
    // Waiting items too. The panel's "Deshacer" brings any of them back.
    const BY: Record<string, string> = {
      contestado: "Revisión automática · contestado por correo",
      ya_no: "Revisión automática · el huésped ya no lo necesita",
      panel: "Revisión automática · confirmado en el panel",
    };
    for (const x of (body.resolve || []).slice(0, 50)) {
      const it = items.find((y) => y._key === x.key);
      // If a person already undid an automatic resolution of this item, the review leaves it alone
      const undone = (it?.history || []).some((h) => h.status === "resolved" && /^Revisión automática|^Correo de concierge/.test(h.by));
      if (it && !undone && (it.status === "open" || it.status === "waiting")) items = setStatus(items, it._key, "resolved", BY[String(x.reason || "")] || BY.contestado);
    }
    for (const x of (body.add || []).slice(0, 30)) {
      const text = String(x.text || "").trim();
      if (text) items = [...items, newItem(text, String(x.askedOn || ""), "email", "Correo del huésped", String(x.until || ""))];
    }
    const processedAt = body.processedAt && !isNaN(Date.parse(body.processedAt)) ? new Date(body.processedAt).toISOString() : undefined;
    await saveFollowup(r.id, items, processedAt);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
