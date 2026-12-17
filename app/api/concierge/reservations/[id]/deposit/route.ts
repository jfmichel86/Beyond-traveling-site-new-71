// Concierge panel: deposits to book the guest's services with suppliers (50%).
// POST /api/concierge/reservations/<id>/deposit
//   { action: "request", links }  → asks the guest (email with their "Confirm & pay" page) for every
//                                   service that needs a deposit, has a price and isn't paid yet
//   { action: "paid" }            → the deposit arrived: those services are marked as paid
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, saveDeposits, sendViaSheet } from "@/lib/concierge";
import { needsDeposit, depositOf, type ConciergeService } from "@/lib/conciergeServices";
import { fmtDate, freeCancelUntil, highDemandOf, addDays } from "@/lib/arrival";
import { renderDepositRequestEmail } from "@/lib/arrivalEmail";
import { reminderLang } from "@/lib/arrivalReminders";

export const dynamic = "force-dynamic";

const cap = (x: string) =>
  x
    .replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom)(\.?,?\s+\d)/gi, (_m, p: string, w: string, r: string) => p + w.charAt(0).toUpperCase() + w.slice(1) + r)
    .replace(/(\d\s+de\s+)(ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "demo" }, { status: 409 });
  let body: { action?: string; links?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const r = await getReservationById(params.id);
  if (!r) return NextResponse.json({ ok: false }, { status: 404 });
  const now = new Date().toISOString();

  if (body.action === "paid") {
    const services = r.services.map((s): ConciergeService =>
      s.depositStatus === "requested" || s.depositStatus === "accepted" ? { ...s, depositStatus: "paid", depositPaidAt: now } : s
    );
    if (!services.some((s, i) => s !== r.services[i])) return NextResponse.json({ ok: false, error: "nothing" }, { status: 409 });
    await saveDeposits(r.id, services);
    return NextResponse.json({ ok: true, services });
  }

  if (body.action !== "request") return NextResponse.json({ ok: false }, { status: 400 });
  const links = String(body.links || "").slice(0, 2000);
  const ask = (s: ConciergeService) => needsDeposit(s) && (s.cost || 0) > 0 && s.depositStatus !== "paid";
  const services = r.services.map((s): ConciergeService =>
    ask(s)
      ? {
          ...s,
          // A new price or a service added later: asked again (the guest accepts again)
          depositStatus: s.depositStatus === "accepted" && s.depositAmount === depositOf({ cost: s.cost, depositAmount: undefined }) ? "accepted" : "requested",
          depositAmount: depositOf({ cost: s.cost, depositAmount: undefined }),
          depositRequestedAt: s.depositRequestedAt || now,
        }
      : s
  );
  const items = services.filter((s) => s.depositStatus === "requested" || s.depositStatus === "accepted");
  if (!items.length) return NextResponse.json({ ok: false, error: "nothing" }, { status: 409 });
  const email = r.answers?.main?.email || r.email || "";
  if (!/@/.test(email)) return NextResponse.json({ ok: false, error: "no-email" }, { status: 409 });
  await saveDeposits(r.id, services, { depositLinks: links });

  const lang = reminderLang(r);
  const es = lang === "es";
  const pending = services.filter((s) => s.depositStatus === "requested" || s.depositStatus === "accepted");
  const { subject, html, text } = renderDepositRequestEmail({
    lang,
    guestName: r.answers?.main?.name || r.guestName,
    villa: r.villa,
    dates: `${cap(fmtDate(r.checkIn, es, true))} → ${cap(fmtDate(r.checkOut, es, true))}`,
    items: pending.map((s) => ({
      name: (es ? s.name : s.nameEn || s.name) || "",
      when: cap((es ? s.when : s.whenEn || s.when) || ""),
      price: s.cost || 0,
      deposit: depositOf(s),
      cancelUntil: cap(fmtDate(freeCancelUntil(s.sortDate || r.checkIn).date, es)),
    })),
    total: pending.reduce((n, s) => n + depositOf(s), 0),
    link: `https://www.beyondtravelingmx.com${es ? "/es" : ""}/arrival/${r.code}/deposito`,
    highDemand: !!(highDemandOf(r.checkIn) || highDemandOf(addDays(r.checkOut, -1))),
  });
  try {
    await sendViaSheet({ email, subject, html, text, bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "", thread: "guest", guestEmail: r.email || email });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "send-failed", services }, { status: 500 });
  }
  return NextResponse.json({ ok: true, services, by: session.email });
}
