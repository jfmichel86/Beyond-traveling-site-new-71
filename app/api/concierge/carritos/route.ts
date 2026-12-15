// Concierge panel, "Carritos" tab: assign a requested cart to one of our carts, or block a cart's dates.
// POST /api/concierge/carritos
//   { action: "assign", unit, cart: "c1" | "c2" | "ext" | "" }   ("" = back to the suggestion)
//   { action: "block", cart: "c1" | "c2", from, to, reason }
//   { action: "unblock", key }
//   { action: "request", reservationId, size: "4" | "6", qty, from, to }   (cart request added by the concierge)
//   { action: "removeRequest", reservationId, key }                       (only requests added here)
//   { action: "email" }   deliveries and pick-ups of the next 7 days to Andrés
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getCartFleet, getReservationById, saveCartFleet, saveConciergeData } from "@/lib/concierge";
import { FLEET, addDay, cartPrice, daysBetween, overlaps, type CartFleetData, type CartTarget, type CartUnit, type FleetId } from "@/lib/golfCarts";
import { fmtDate } from "@/lib/arrival";
import { isOff, sortServices, type ConciergeService } from "@/lib/conciergeServices";
import { cartUnitsOf, loadAll, servicesOf } from "@/app/concierge/data";
import { CART_EMAIL_TO, plusDays, renderCartEmail } from "@/lib/cartEmail";
import { sendViaSheet } from "@/lib/concierge";

export const dynamic = "force-dynamic";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const fleetIds = FLEET.map((c) => c.id) as string[];
const key = () => Math.random().toString(36).slice(2, 12);

/** Bookings (saved assignments) and blocks that already use this cart on these dates. A cart can never be double-booked. */
function busyWith(cart: FleetId, dates: { from: string; to: string }, units: CartUnit[], data: CartFleetData, exceptUnit = "") {
  const byUnit = new Map(units.map((u) => [u.unit, u]));
  const out: string[] = [];
  for (const a of data.assignments) {
    if (a.cart !== cart || a.unit === exceptUnit) continue;
    const o = byUnit.get(a.unit);
    if (o && !isOff(o.status) && overlaps(dates, o)) out.push(`${o.guest} (${o.villa}, ${fmtDate(o.from, true)} → ${fmtDate(o.to, true)})`);
  }
  if (exceptUnit)
    for (const b of data.blocks)
      if (b.cart === cart && overlaps(dates, { from: b.from, to: addDay(b.to) })) out.push(`bloqueo: ${b.reason || "sin motivo"} (${fmtDate(b.from, true)} → ${fmtDate(b.to, true)})`);
  return out;
}

export async function POST(req: Request) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  try {
    if (body.action === "email") {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bahia_Banderas" });
      const mail = renderCartEmail({ units: cartUnitsOf(await loadAll()), data: await getCartFleet(), from: today, to: plusDays(today, 6), title: "Próximos 7 días" });
      await sendViaSheet({ email: CART_EMAIL_TO, subject: mail.subject, html: mail.html, text: mail.text });
      return NextResponse.json({ ok: true, moves: mail.count, to: CART_EMAIL_TO });
    }
    // Cart requests live in the rental's services (so they show in Servicios, the statement and the total)
    if (body.action === "request" || body.action === "removeRequest") {
      const id = typeof body.reservationId === "string" ? body.reservationId : "";
      const r = id ? await getReservationById(id) : null;
      if (!r) return NextResponse.json({ ok: false }, { status: 404 });
      let services = servicesOf(r);
      if (body.action === "request") {
        const { size, from, to } = body;
        const qty = Math.round(Number(body.qty));
        if (!(size === "4" || size === "6") || !isDate(from) || !isDate(to) || to <= from || !(qty >= 1 && qty <= 4))
          return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
        const days = daysBetween(from, to);
        const added: ConciergeService[] = Array.from({ length: qty }, () => {
          const k = key();
          return {
            _key: k,
            key: `manual-cart-${k}`,
            source: "manual",
            name: "Carrito de golf adicional",
            detail: `${size} pasajeros · ${days} ${days === 1 ? "día" : "días"} · agregado por el concierge`,
            when: `${fmtDate(from, true)} → ${fmtDate(to, true)}`,
            sortDate: from,
            status: "pending",
            cost: cartPrice(size, from, to, r.checkIn),
            notes: "",
            charge: true,
            nameEn: "Extra golf cart",
            detailEn: `${size}-passenger · ${days} ${days === 1 ? "day" : "days"}`,
            whenEn: `${fmtDate(from)} → ${fmtDate(to)}`,
            cart: { size, from, to },
          };
        });
        services = sortServices([...services, ...added]);
      } else {
        const k = typeof body.key === "string" ? body.key : "";
        if (!k.startsWith("manual-cart-") || !services.some((x) => x.key === k && x.source === "manual")) return NextResponse.json({ ok: false }, { status: 404 });
        services = services.filter((x) => x.key !== k);
        const data = await getCartFleet();
        const before = data.assignments.length;
        data.assignments = data.assignments.filter((a) => a.unit !== `${r.id}|${k}`);
        if (data.assignments.length !== before) await saveCartFleet(data);
      }
      await saveConciergeData(r.id, { services, generalNotes: r.generalNotes, addVat: r.addVat });
      return NextResponse.json({ ok: true });
    }

    const data = await getCartFleet();
    if (body.action === "assign") {
      const unit = typeof body.unit === "string" ? body.unit.slice(0, 200) : "";
      const cart = body.cart;
      if (!unit || !(cart === "" || cart === "ext" || fleetIds.includes(cart as string))) return NextResponse.json({ ok: false }, { status: 400 });
      if (fleetIds.includes(cart as string)) {
        const units = cartUnitsOf(await loadAll());
        const u = units.find((x) => x.unit === unit);
        if (!u) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
        const busy = busyWith(cart as FleetId, u, units, data, unit);
        if (busy.length) return NextResponse.json({ ok: false, error: "busy", with: busy }, { status: 409 });
      }
      data.assignments = data.assignments.filter((a) => a.unit !== unit);
      if (cart) data.assignments.push({ _key: key(), unit, cart: cart as CartTarget, by: session.email, at: new Date().toISOString() });
    } else if (body.action === "block") {
      const { cart, from, to } = body;
      if (!fleetIds.includes(cart as string) || !isDate(from) || !isDate(to) || to < from) return NextResponse.json({ ok: false }, { status: 400 });
      const busy = busyWith(cart as FleetId, { from, to: addDay(to) }, cartUnitsOf(await loadAll()), data);
      if (busy.length) return NextResponse.json({ ok: false, error: "busy", with: busy }, { status: 409 });
      data.blocks.push({ _key: key(), cart: cart as FleetId, from, to, reason: typeof body.reason === "string" ? body.reason.slice(0, 200) : "" });
    } else if (body.action === "unblock") {
      data.blocks = data.blocks.filter((b) => b._key !== body.key);
    } else {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    await saveCartFleet(data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
