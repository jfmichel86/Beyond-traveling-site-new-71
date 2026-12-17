// The guest accepts the cancellation policy for the services their concierge quoted (deposit page).
// POST /api/arrival/<code>/deposit-accept  { name, lang }
import { NextResponse } from "next/server";
import { conciergeReady, getReservation, isValidCode, saveDeposits, sendViaSheet } from "@/lib/concierge";
import { depositOf, type ConciergeService } from "@/lib/conciergeServices";
import { GROCERY_EMAIL } from "@/lib/groceries";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function POST(req: Request, { params }: { params: { code: string } }) {
  if (params.code === "demo") return NextResponse.json({ ok: true, demo: true }); // preview: nothing is saved
  if (!isValidCode(params.code) || !conciergeReady()) return NextResponse.json({ ok: false }, { status: 400 });
  let body: { name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const name = String(body.name || "").trim().slice(0, 120);
  if (!name) return NextResponse.json({ ok: false, error: "name" }, { status: 400 });
  const r = await getReservation(params.code);
  if (!r) return NextResponse.json({ ok: false }, { status: 404 });
  const now = new Date().toISOString();
  const services = (r.services || []).map((s): ConciergeService => (s.depositStatus === "requested" ? { ...s, depositStatus: "accepted", depositAcceptedAt: now } : s));
  const accepted = services.filter((s) => s.depositStatus === "accepted");
  await saveDeposits(r.id, services, { depositTermsAt: now, depositTermsName: name });

  // Let the concierge know right away: the deposit is on its way
  const total = accepted.reduce((n, s) => n + depositOf(s), 0);
  const guest = r.answers?.main?.name || r.guestName;
  const lines = accepted.map((s) => `${s.name} · ${s.when} · depósito MXN ${depositOf(s).toLocaleString("en-US")}`);
  await sendViaSheet({
    email: GROCERY_EMAIL,
    subject: `Aceptó la política · depósito por recibir · ${guest} · ${r.villa}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#33363B">
      <p><b>${esc(guest)}</b> (${esc(r.villa)}) aceptó la política de cancelación (firmó: ${esc(name)}) y va a pagar el depósito de <b>MXN ${total.toLocaleString("en-US")}</b>:</p>
      <ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
      <p>Cuando llegue el pago, márcalo en el panel con "Depósito recibido" y reserva con los proveedores.</p>
      <p><a href="https://www.beyondtravelingmx.com/concierge/${encodeURIComponent(r.id)}">Abrir la renta en el panel</a></p></div>`,
    text: `${guest} aceptó la política de cancelación (firmó: ${name}) y va a pagar el depósito de MXN ${total}:\n${lines.join("\n")}`,
    bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "",
    thread: "internal",
    guestEmail: r.email || r.answers?.main?.email || "",
  }).catch((err) => console.error(err));
  return NextResponse.json({ ok: true });
}
