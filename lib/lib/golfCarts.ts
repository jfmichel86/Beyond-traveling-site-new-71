// ─────────────────────────────────────────────────────────────
// Our own golf carts (two 6-passenger carts we rent to guests who ask for an
// extra cart in the arrival guide). Shared by the server and the "Carritos"
// tab of the concierge panel. No server-only imports here.
//
// Rules
// - Every extra cart a guest asks for is one "unit" (2 × 4-passenger = 2 units).
// - The concierge assigns each unit to Carro de Paco, Carro de Oscar or an outside supplier.
//   Units not assigned yet get a suggestion: 6-passenger requests first, then
//   4-passenger ones, each to a cart that's free on those dates; otherwise outside supplier.
// - A 4-passenger request served with one of our 6-passenger carts is charged as 4-passenger.
// - Same-day handover is fine: a cart picked up in the morning can go to another villa that afternoon.
// ─────────────────────────────────────────────────────────────

import { GOLF_CARTS, seasonFor, type CartSize } from "@/lib/arrival";
import { isOff, type ServiceStatus } from "@/lib/conciergeServices";

export const FLEET = [
  { id: "c1", name: "Carro de Paco", seats: 6 },
  { id: "c2", name: "Carro de Oscar", seats: 6 },
] as const;
export type FleetId = (typeof FLEET)[number]["id"];
/** Where a unit goes: one of our carts, or an outside supplier. */
export type CartTarget = FleetId | "ext";
export const TARGET_LABEL: Record<CartTarget, string> = { c1: FLEET[0].name, c2: FLEET[1].name, ext: "Proveedor externo" };

export type CartUnit = {
  /** `${reservationId}|${serviceKey}` — one cart = one service of the rental. */
  unit: string;
  reservationId: string;
  bookingId: string;
  serviceKey: string; // the rental's service for this cart ("cart-<id>", "cart-<id>-2", "manual-cart-…")
  guest: string;
  villa: string;
  from: string; // delivery day (YYYY-MM-DD)
  to: string; // pick-up day
  days: number;
  size: CartSize; // what the guest asked for
  n: number; // 1-based, when the guest asked for more than one
  of: number;
  amount: number; // MXN charged to the guest for this cart
  status: ServiceStatus;
  /** Added by the concierge in this tab (not from the arrival guide); can be deleted here. */
  manual: boolean;
};

export type CartAssignment = { _key: string; unit: string; cart: CartTarget; by: string; at: string };
export type CartBlock = { _key: string; cart: FleetId; from: string; to: string; reason: string };
export type CartFleetData = { assignments: CartAssignment[]; blocks: CartBlock[] };

export const daysBetween = (a: string, b: string) =>
  Math.max(1, Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000));

/** Price list for one cart: per day, by the season of the rental's check-in. */
export const cartPrice = (size: CartSize, from: string, to: string, checkIn: string) => GOLF_CARTS[seasonFor(checkIn)][size] * daysBetween(from, to);

/** Two stays overlap if one starts before the other ends (same-day handover allowed). */
export const overlaps = (a: { from: string; to: string }, b: { from: string; to: string }) => a.from < b.to && b.from < a.to;

export type PlannedUnit = CartUnit & {
  /** Saved by the concierge, or null. */
  assigned: CartTarget | null;
  /** Where it goes: the saved one, or the suggestion. */
  target: CartTarget;
  suggested: boolean;
  /** A 4-passenger request served with our 6-passenger cart (charged as 4). */
  upgraded: boolean;
  warnings: string[];
};

/** Assigns every unit (saved choice or suggestion) and flags conflicts. */
export function planCarts(units: CartUnit[], data: CartFleetData, today: string): PlannedUnit[] {
  const saved = new Map(data.assignments.map((a) => [a.unit, a.cart]));
  const active = (u: CartUnit) => !isOff(u.status);
  const plan = new Map<string, CartTarget>();
  // 1) what the concierge already chose
  for (const u of units) {
    const s = saved.get(u.unit);
    if (s && active(u)) plan.set(u.unit, s);
  }
  // 2) suggestions for the rest (still to come), 6-passenger requests first
  const busy = (cart: FleetId, u: CartUnit) =>
    data.blocks.some((b) => b.cart === cart && overlaps(u, { from: b.from, to: addDay(b.to) })) ||
    units.some((o) => o.unit !== u.unit && plan.get(o.unit) === cart && active(o) && overlaps(u, o));
  const open = units
    .filter((u) => active(u) && !plan.has(u.unit) && u.to >= today)
    .sort((a, b) => Number(b.size) - Number(a.size) || a.from.localeCompare(b.from) || a.unit.localeCompare(b.unit));
  for (const u of open) {
    const free = FLEET.find((c) => !busy(c.id, u));
    plan.set(u.unit, free ? free.id : "ext");
  }

  return units.map((u) => {
    const target = plan.get(u.unit) || saved.get(u.unit) || "ext";
    const warnings: string[] = [];
    if (active(u) && target !== "ext") {
      const clash = units.filter((o) => o.unit !== u.unit && active(o) && plan.get(o.unit) === target && overlaps(u, o));
      for (const o of clash) warnings.push(`Se cruza con ${o.guest} (${o.villa}) en ${TARGET_LABEL[target]}`);
      const blk = data.blocks.find((b) => b.cart === target && overlaps(u, { from: b.from, to: addDay(b.to) }));
      if (blk) warnings.push(`${TARGET_LABEL[target]} está bloqueado: ${blk.reason || "sin motivo"}`);
    }
    // A 6-passenger request going to an outside supplier while one of our carts serves a 4-passenger request on those dates
    if (active(u) && u.size === "6" && target === "ext") {
      const four = units.find((o) => o.size === "4" && active(o) && plan.get(o.unit) !== "ext" && overlaps(u, o));
      if (four) warnings.push(`${TARGET_LABEL[plan.get(four.unit) as CartTarget]} lleva un pedido de 4 pasajeros (${four.guest}) en esas fechas: conviene darle el propio a este pedido de 6 y mandar el de 4 con el proveedor externo.`);
    }
    return {
      ...u,
      assigned: saved.get(u.unit) || null,
      target,
      suggested: !saved.has(u.unit),
      upgraded: u.size === "4" && target !== "ext",
      warnings,
    };
  });
}

export function addDay(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Days of a unit that fall inside [from, to) (for the month's occupancy and income). */
export function nightsIn(u: { from: string; to: string }, from: string, to: string) {
  const a = u.from > from ? u.from : from;
  const b = u.to < to ? u.to : to;
  return a < b ? daysBetween(a, b) : 0;
}
