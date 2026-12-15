// Email to Andrés (who delivers and picks up our golf carts): deliveries and
// pick-ups of our two carts (Carro de Paco, Carro de Oscar) in a date range. Only carts the concierge
// has assigned (suggestions can still change, so they're left out).
// Sent from the Carritos tab (button), every Sunday (next 7 days) and every
// evening when there's something the next day (app/api/cron/carritos).

import { fmtDate } from "@/lib/arrival";
import { isOff } from "@/lib/conciergeServices";
import { FLEET, TARGET_LABEL, addDay, type CartFleetData, type CartUnit, type FleetId } from "@/lib/golfCarts";

/** Andrés: delivers and picks up the golf carts. */
export const CART_EMAIL_TO = "andres@beyondtravelingmx.com";

type Move = { date: string; kind: "Entregar" | "Recoger"; cart: FleetId; u: CartUnit };

const NAVY = "#1E3A5F";
const GOLD = "#8F6A2E";
const INK = "#2E3238";
const GREY = "#6B6F76";
const RULE = "#E7DCC7";
const SANS = "Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dayTitle = (d: string) => {
  const s = new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Deliveries and pick-ups of our carts from `from` to `to` (both included). */
export function cartMoves(units: CartUnit[], data: CartFleetData, from: string, to: string): Move[] {
  const assigned = new Map(data.assignments.map((a) => [a.unit, a.cart]));
  const out: Move[] = [];
  for (const u of units) {
    const cart = assigned.get(u.unit);
    if (!cart || cart === "ext" || isOff(u.status)) continue;
    if (u.from >= from && u.from <= to) out.push({ date: u.from, kind: "Entregar", cart, u });
    if (u.to >= from && u.to <= to) out.push({ date: u.to, kind: "Recoger", cart, u });
  }
  // Pick-ups first: the same cart can be picked up in the morning and delivered in the afternoon
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? a.cart.localeCompare(b.cart) : a.kind === "Recoger" ? -1 : 1));
}

/** Where each cart is on a day (with a guest, or free). */
function whereIs(units: CartUnit[], data: CartFleetData, day: string) {
  const assigned = new Map(data.assignments.map((a) => [a.unit, a.cart]));
  return FLEET.map((c) => {
    const u = units.find((x) => assigned.get(x.unit) === c.id && !isOff(x.status) && x.from <= day && day < x.to);
    return { cart: c.name, text: u ? `en ${u.villa} (${u.guest}) hasta el ${fmtDate(u.to, true)}` : "libre" };
  });
}

export function renderCartEmail(o: { units: CartUnit[]; data: CartFleetData; from: string; to: string; title: string }) {
  const moves = cartMoves(o.units, o.data, o.from, o.to);
  const byDay = new Map<string, Move[]>();
  for (const m of moves) { if (!byDay.has(m.date)) byDay.set(m.date, []); byDay.get(m.date)!.push(m); }
  const range = o.from === o.to ? fmtDate(o.from, true) : `${fmtDate(o.from, true)} al ${fmtDate(o.to, true)}`;
  const subject = moves.length
    ? `Chisco Carts · ${o.title} · ${moves.length} ${moves.length === 1 ? "movimiento" : "movimientos"} (${range})`
    : `Chisco Carts · ${o.title} · sin entregas ni recolecciones (${range})`;

  const row = (m: Move) => {
    const sameDay = (byDay.get(m.date) || []).some((x) => x !== m && x.cart === m.cart && x.kind !== m.kind);
    return `<tr>
      <td width="88" style="width:88px;padding:10px 12px 10px 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:14px;font-weight:bold;color:${m.kind === "Entregar" ? "#1F6B3A" : GOLD};white-space:nowrap;vertical-align:top">${m.kind}</td>
      <td width="88" style="width:88px;padding:10px 12px 10px 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:14px;font-weight:bold;color:${NAVY};white-space:nowrap;vertical-align:top">${esc(TARGET_LABEL[m.cart])}</td>
      <td style="padding:10px 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:14px;line-height:1.5;color:${INK};vertical-align:top">
        ${m.kind === "Entregar" ? "a" : "en"} <b>${esc(m.u.villa)}</b> · ${esc(m.u.guest)}${m.u.bookingId ? ` · ${esc(m.u.bookingId)}` : ""}
        <br><span style="color:${GREY};font-size:13px">${m.kind === "Entregar" ? `Se queda hasta el ${esc(fmtDate(m.u.to, true))}` : `Lo tuvo desde el ${esc(fmtDate(m.u.from, true))}`}${sameDay ? " · cambio el mismo día: primero recoger, luego entregar" : ""}</span>
      </td>
    </tr>`;
  };

  const days = [...byDay.entries()]
    .map(
      ([d, list]) => `<p style="margin:22px 0 4px;font-family:${SERIF};font-size:18px;color:${NAVY}">${esc(dayTitle(d))}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;table-layout:fixed">${list.map(row).join("")}</table>`
    )
    .join("");

  const now = whereIs(o.units, o.data, o.from);
  const status = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin-top:6px">${now
    .map((x) => `<tr><td style="padding:6px 12px 6px 0;font-family:${SANS};font-size:14px;font-weight:bold;color:${NAVY};white-space:nowrap">${esc(x.cart)}</td><td style="padding:6px 0;font-family:${SANS};font-size:14px;color:${INK}">${esc(x.text)}</td></tr>`)
    .join("")}</table>`;

  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#ffffff">
  <div style="max-width:600px;margin:0 auto;padding:28px 22px">
    <p style="margin:0;font-family:${SANS};font-size:11px;letter-spacing:3px;color:${GOLD}">CHISCO CARTS · BEYOND TRAVELING</p>
    <p style="margin:6px 0 4px;font-family:${SERIF};font-size:24px;color:${NAVY}">${esc(o.title)}</p>
    <p style="margin:0 0 18px;font-family:${SANS};font-size:14px;color:${GREY}">${esc(range)}</p>
    <p style="margin:0;font-family:${SANS};font-size:12px;letter-spacing:2px;color:${GOLD}">DÓNDE ESTÁN AL INICIO (${esc(fmtDate(o.from, true).toUpperCase())})</p>
    ${status}
    ${moves.length ? days : `<p style="margin:22px 0 0;font-family:${SANS};font-size:15px;color:${INK}">No hay entregas ni recolecciones de ${esc(FLEET.map((c) => c.name).join(" ni "))} en estas fechas.</p>`}
    <p style="margin:28px 0 0;padding-top:14px;border-top:1px solid ${RULE};font-family:${SANS};font-size:12px;line-height:1.6;color:${GREY}">
      Solo incluye los carritos ya asignados por el concierge. Si algo cambia, responde a este correo.
    </p>
  </div></body></html>`;

  const text = [
    `CHISCO CARTS · ${o.title} · ${range}`,
    "",
    ...now.map((x) => `${x.cart}: ${x.text}`),
    "",
    ...(moves.length
      ? [...byDay.entries()].flatMap(([d, list]) => [dayTitle(d), ...list.map((m) => `  ${m.kind} ${TARGET_LABEL[m.cart]} ${m.kind === "Entregar" ? "a" : "en"} ${m.u.villa} · ${m.u.guest}`), ""])
      : ["No hay entregas ni recolecciones en estas fechas."]),
  ].join("\n");

  return { subject, html, text, count: moves.length };
}

export const plusDays = (iso: string, n: number) => {
  let d = iso;
  for (let i = 0; i < n; i++) d = addDay(d);
  return d;
};
