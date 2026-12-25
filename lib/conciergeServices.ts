// ─────────────────────────────────────────────────────────────
// Concierge panel: the services a guest asked for in the arrival guide,
// one row each, with the concierge's status, cost, notes and whether it's
// charged at check-out. Shared by the server (building/merging) and the
// panel (totals). No server-only imports here.
// ─────────────────────────────────────────────────────────────

import {
  type ArrivalAnswers,
  type Reservation,
  type CartSize,
  VEHICLES,
  vehicleName,
  GOLF_CARTS,
  seasonFor,
  GROCERY_FEE,
  VAT_PCT,
  fmtDate,
  accessFeeUsd,
  groupCounts,
  addDays,
  RESERVATION_LABELS,
  RESTAURANT_MEAL,
  CELEBRATION_EXTRAS,
  flightLabel,
  BABY_ITEMS,
  normalizeAnswers,
  leadOf, rideOf, sharedText, waitText, pickText, noteText, specialBreakfast,
  celebrationTitle,
  slotTime,
  setupOf,
  parseTime,
  fewText,
  mealIncluded,
  mealOffered,
} from "@/lib/arrival";

export type ServiceStatus = "pending" | "requested" | "confirmed" | "unavailable" | "cancelled";

export const STATUS_ORDER: ServiceStatus[] = ["pending", "requested", "confirmed", "unavailable", "cancelled"];
export const STATUS_LABEL: Record<ServiceStatus, string> = {
  pending: "Pendiente",
  requested: "Solicitado",
  confirmed: "Confirmado",
  unavailable: "No disponible",
  cancelled: "Cancelado",
};
/** Pill colours of each status (panel). */
export const STATUS_STYLE: Record<ServiceStatus, string> = {
  pending: "bg-bt-sand text-[#4A4E55]",
  requested: "bg-[#DCE6F2] text-bt-navy",
  confirmed: "bg-[#DDEEDF] text-[#1F6B3A]",
  unavailable: "bg-[#F6E0CF] text-[#8A4B12]",
  cancelled: "bg-[#E4E4E4] text-[#5A5E65]",
};
/** Not happening (not available, or cancelled): left out of totals, charges and cart planning. */
export const isOff = (s: ServiceStatus) => s === "unavailable" || s === "cancelled";


export type ConciergeService = {
  _key: string; // Sanity array key
  key: string; // stable id from the guide (e.g. "arr-x1"), or "manual-…"
  source: "guide" | "manual";
  name: string;
  detail: string;
  when: string;
  sortDate: string; // YYYY-MM-DD, for ordering
  status: ServiceStatus;
  cost: number | null; // MXN charged to the guest
  notes: string;
  charge: boolean; // charged at check-out
  guestRemoved?: boolean; // the guest no longer asks for it (kept because the concierge had worked on it)
  /** The guest changed (or newly asked for) this after sending the guide; cleared when the concierge changes its status. */
  guestChangedAt?: string; // YYYY-MM-DD
  guestChangeKind?: "changed" | "added";
  /** Deposit to book it with the supplier (50%): asked → accepted by the guest (cancellation policy) → received. */
  depositStatus?: "requested" | "accepted" | "paid";
  depositAmount?: number; // MXN
  depositRequestedAt?: string; // ISO
  depositAcceptedAt?: string; // ISO
  depositPaidAt?: string; // ISO
  /** Extra golf cart (one cart per service): size asked for and dates, for the "Carritos" tab. */
  cart?: { size: CartSize; from: string; to: string };
  /** The guest's preferred days (activities, celebrations), shown in the day and time picker. */
  asked?: { date: string; time: string }[];
  /** Day and time the reservation was booked for, chosen by the concierge. While set, when/whenEn/sortDate say this one
   *  and guestWhen… keep what the guest asked for (or what was typed, in services added by hand). */
  setDate?: string; // YYYY-MM-DD
  setTime?: string; // "7:30 pm"
  guestWhen?: string;
  guestWhenEn?: string;
  guestSortDate?: string;
  // English versions, for the guest's statement (services from the guide only)
  nameEn?: string;
  detailEn?: string;
  whenEn?: string;
};

/** Needs a reservation with a day and time: activities, dinners, golf, celebrations and services added by hand.
 *  Not the transfers (they follow the flights) nor the extra golf carts (Carritos tab). */
export const isBookable = (s: Pick<ConciergeService, "key" | "source" | "cart" | "guestRemoved">) =>
  !s.guestRemoved && (/^(act|cel)-/.test(s.key) || (s.source === "manual" && !s.cart));
/** The concierge should choose the day and time when confirming it (a celebration already has its day). */
export const asksBooking = (s: Pick<ConciergeService, "key" | "source" | "cart" | "guestRemoved" | "setDate" | "name">) =>
  isBookable(s) && !s.setDate && !s.key.startsWith("cel-");
/** Confirmed without the day and time it was booked for. One preferred day with an exact time is enough. */
export const missingBooking = (s: Pick<ConciergeService, "key" | "source" | "cart" | "guestRemoved" | "setDate" | "name" | "status" | "asked">) =>
  s.status === "confirmed" && asksBooking(s) && !(s.asked?.length === 1 && parseTime(s.asked[0].time) !== null);

/** The day a request counts for today: not booked yet, its next preferred day still to come ("any day": the rest of the stay). */
export const nextDate = (s: Pick<ConciergeService, "sortDate" | "setDate" | "asked" | "key">, today: string, checkOut: string) => {
  if (s.setDate || !s.asked || !s.key.startsWith("act-") || !s.sortDate || s.sortDate >= today) return s.sortDate;
  if (!s.asked.length) return today <= checkOut ? today : s.sortDate;
  return s.asked.map((x) => x.date).filter((d) => d >= today).sort()[0] || s.sortDate;
};

const bookedText = (date: string, time: string) => ({
  when: [fmtDate(date, true), time].filter(Boolean).join(" · "),
  whenEn: [fmtDate(date, false), time].filter(Boolean).join(" · "),
  sortDate: date,
});
/** The service with the day and time it was booked for. */
export const setBooking = <T extends Partial<ConciergeService> & { when: string; sortDate: string }>(s: T, date: string, time: string): T => ({
  ...s,
  ...(s.setDate ? {} : { guestWhen: s.when, guestWhenEn: s.whenEn, guestSortDate: s.sortDate }),
  setDate: date,
  setTime: time,
  ...bookedText(date, time),
});
/** Back to what the guest asked for. */
export const clearBooking = <T extends Partial<ConciergeService> & { when: string; sortDate: string }>(s: T): T =>
  s.setDate
    ? { ...s, when: s.guestWhen || "", whenEn: s.guestWhenEn, sortDate: s.guestSortDate || s.sortDate, setDate: undefined, setTime: undefined, guestWhen: undefined, guestWhenEn: undefined, guestSortDate: undefined }
    : s;

const daysBetween = (a: string, b: string) =>
  Math.max(1, Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000));
const randKey = () => Math.random().toString(36).slice(2, 12);

type Draft = Omit<ConciergeService, "_key" | "status" | "notes"> & { status?: ServiceStatus; notes?: string };

/** Every service the guest asked for, in Spanish (with English copies), with the prices we already know. */
export function servicesFromAnswers(r: Reservation, a: ArrivalAnswers): Draft[] {
  const es = build(r, a, "es");
  const en = new Map(build(r, a, "en").map((x) => [x.key, x]));
  return es.map((x) => ({ ...x, nameEn: en.get(x.key)?.name, detailEn: en.get(x.key)?.detail, whenEn: en.get(x.key)?.when }));
}

function build(r: Reservation, a: ArrivalAnswers, lang: "en" | "es"): Draft[] {
  const ES = lang === "es";
  const t = (en: string, esText: string) => (ES ? esText : en);
  const d = (iso: string) => fmtDate(iso, ES);
  const out: Draft[] = [];
  const add = (x: Omit<Draft, "source">) => out.push({ source: "guide", ...x });

  const setup = setupOf(r);

  // Access cards (Club Punta Mita)
  const c = groupCounts(a.people);
  if (setup.puntaMita && c.adults + c.children > 0)
    add({
      key: "access-cards",
      name: t("Club Punta Mita access cards", "Tarjetas de acceso Club Punta Mita"),
      detail: t(
        `${c.adults} ${c.adults === 1 ? "adult" : "adults"}, ${c.children} ${c.children === 1 ? "child" : "children"} 5–13 · estimate USD ${accessFeeUsd(a.people).toFixed(2)}`,
        `${c.adults} ${c.adults === 1 ? "adulto" : "adultos"}, ${c.children} ${c.children === 1 ? "niño" : "niños"} de 5 a 13 · estimado USD ${accessFeeUsd(a.people).toFixed(2)}`
      ),
      when: d(r.checkIn),
      sortDate: r.checkIn,
      cost: null,
      charge: true,
    });

  // Baby items (crib, high chair…): to have ready at the villa
  const baby = [
    ...(a.babyItems || []).map((k) => { const b = BABY_ITEMS.find((x) => x.key === k); return b ? (ES ? b.es : b.en) : k; }),
    ...(a.babyNotes?.trim() ? [a.babyNotes.trim()] : []),
  ];
  if (baby.length)
    add({
      key: "baby-items",
      name: t("Baby items", "Artículos para bebé"),
      detail: baby.join(" · "),
      when: d(r.checkIn),
      sortDate: r.checkIn,
      cost: null,
      charge: false,
    });

  // Transfers
  if (a.transport === "yes") {
    for (const f of a.arrivals) {
      const lead = leadOf(a.arrivals, f, false); // rides in another flight's vehicle: charged there
      const share = sharedText(a.arrivals, f, false, ES);
      const v = VEHICLES.find((x) => x.key === f.vehicle);
      add({
        key: `arr-${f.id}`,
        name: t("Arrival transfer", "Traslado de llegada"),
        detail: [lead ? t("Shared vehicle", "Vehículo compartido") : vehicleName(f.vehicle), `${f.people} ${f.people === 1 ? t("person", "persona") : t("people", "personas")}`, flightLabel(f, ES), f.party, share, waitText(a.arrivals, f, ES), f.carSeats ? `${f.carSeats} ${t(f.carSeats === 1 ? "car seat" : "car seats", f.carSeats === 1 ? "silla de auto" : "sillas de auto")}` : "", f.boosters ? `${f.boosters} ${t(f.boosters === 1 ? "booster seat" : "booster seats", f.boosters === 1 ? "elevador" : "elevadores")}` : "", noteText(f.note, ES)].filter(Boolean).join(" · "),
        when: `${d(f.date)} · ${t("lands", "aterriza")} ${f.private ? "~" : ""}${f.time || t("time TBC", "hora por confirmar")}`,
        sortDate: f.date,
        cost: lead ? null : v ? v.mxn : null,
        charge: !lead,
      });
    }
    for (const f of a.departures) {
      const lead = leadOf(a.departures, f, true);
      const share = sharedText(a.departures, f, true, ES);
      const v = VEHICLES.find((x) => x.key === f.vehicle);
      const pickup = f.private ? null : rideOf(a.departures, f, true).pickup;
      add({
        key: `dep-${f.id}`,
        name: t("Departure transfer", "Traslado de salida"),
        detail: [lead ? t("Shared vehicle", "Vehículo compartido") : vehicleName(f.vehicle), `${f.people} ${f.people === 1 ? t("person", "persona") : t("people", "personas")}`, `${flightLabel(f, ES)} ${t("departs", "sale")} ${f.private ? "~" : ""}${f.time || t("time TBC", "hora por confirmar")}`.trim(), f.private ? "" : f.intl ? t("international", "internacional") : t("domestic", "nacional"), f.party, share, f.carSeats ? `${f.carSeats} ${t(f.carSeats === 1 ? "car seat" : "car seats", f.carSeats === 1 ? "silla de auto" : "sillas de auto")}` : "", f.boosters ? `${f.boosters} ${t(f.boosters === 1 ? "booster seat" : "booster seats", f.boosters === 1 ? "elevador" : "elevadores")}` : "", noteText(f.note, ES)].filter(Boolean).join(" · "),
        when: `${d(f.date)}${pickup ? ` · ${t("pickup", "recoger")} ${pickup}` : ""}`,
        sortDate: f.date,
        cost: lead ? null : v ? v.mxn : null,
        charge: !lead,
      });
    }
  }

  if (a.lateCheckout?.want)
    add({
      key: "late-checkout",
      name: t("Late check-out", "Salida tardía"),
      detail: t(`Until ${a.lateCheckout.time || "?"} (request)`, `Hasta las ${a.lateCheckout.time || "?"} (solicitud)`),
      when: d(r.checkOut),
      sortDate: r.checkOut,
      cost: null,
      charge: false,
    });

  // Groceries
  if (a.grocery === "yes") {
    const fee = GROCERY_FEE[r.propertyType] || GROCERY_FEE.villa;
    add({
      key: "grocery",
      name: t("Grocery pre-stocking", "Despensa antes de llegar"),
      detail: t(
        `Fee MXN ${fee.mxn.toLocaleString("en-US")} + ${fee.pct}%, plus the cost of the groceries`,
        `Tarifa MXN ${fee.mxn.toLocaleString("en-US")} + ${fee.pct}%, más el costo de la despensa`
      ),
      when: d(addDays(r.checkIn, -1)),
      sortDate: addDays(r.checkIn, -1),
      cost: Math.round(fee.mxn * (1 + fee.pct / 100)),
      charge: true,
    });
  }

  // Breakfast at the villa (included in the rent): one line per morning with the dishes chosen
  const chef = setup.kitchen === "chef";
  const special = specialBreakfast(r, a);
  for (const m of normalizeAnswers(a).meals) {
    const b = m.breakfast;
    if (!b.on || m.date === r.checkIn || !mealOffered(setup, a, "breakfast")) continue;
    const dishes = [
      b.savory.length ? `${t("Savory", "Salado")}: ${b.savory.map((p) => pickText(p, ES)).join(", ")}` : "",
      b.sweet.length ? `${t("Sweet", "Dulce")}: ${b.sweet.map((p) => pickText(p, ES)).join(", ")}` : "",
    ].filter(Boolean);
    add({
      key: `breakfast-${m.date}`,
      name: t("Breakfast at the villa", "Desayuno en la villa"),
      detail: chef
        ? t("Menu by the chef", "Menú del chef")
        : a.menuLater && !dishes.length
          ? [t("Dishes to be chosen", "Platillos por elegir"), noteText(b.note, ES)].filter(Boolean).join(" · ")
          : [...dishes, ...(dishes.length && !a.menuLater && fewText(b.few, ES) ? [fewText(b.few, ES)] : []), ...(noteText(b.note, ES) ? [noteText(b.note, ES)] : []), special ? t("special breakfast (the same every morning)", "desayuno especial (el mismo todas las mañanas)") : t("fruit, juice, coffee, granola and yogurt", "fruta, jugo, café, granola y yogurt")].join(" · "),
      when: `${d(m.date)} · ${b.time}`,
      sortDate: m.date,
      cost: null,
      charge: false,
    });
  }

  // Lunch / dinner at the villa: included in the rent (no charge) or added for a fee
  for (const m of normalizeAnswers(a).meals) {
    if (m.date === r.checkOut) continue;
    for (const meal of ["lunch", "dinner"] as const) {
      const x = m[meal];
      if (!x.on || !mealOffered(setup, a, meal)) continue;
      const included = mealIncluded(setup, meal);
      const dishes = chef
        ? t("Menu by the chef", "Menú del chef")
        : [x.dishes.length ? x.dishes.map((p) => pickText(p, lang === "es")).join(", ") : t("Dishes to be decided", "Platillos por definir"), x.dishes.length && !a.menuLater ? fewText(x.few, ES) : "", noteText(x.note, ES)].filter(Boolean).join(" · ");
      add({
        key: `${meal}-${m.date}`,
        name: meal === "lunch" ? t("Lunch at the villa", "Comida en la villa") : t("Dinner at the villa", "Cena en la villa"),
        detail: included ? `${dishes} · ${t("included in the rent", "incluida en la renta")}` : dishes,
        when: `${d(m.date)} · ${x.time}`,
        sortDate: m.date,
        cost: included ? null : setup.extraMealsMxn,
        charge: !included,
      });
    }
  }
  // Chef: the group's wishes for the menu
  if (chef && a.chefNotes?.trim())
    add({
      key: "chef-menu",
      name: t("Menu with the chef", "Menú con el chef"),
      detail: a.chefNotes.trim().slice(0, 600),
      when: d(r.checkIn),
      sortDate: r.checkIn,
      cost: null,
      charge: false,
    });

  // Extra golf carts
  const season = seasonFor(r.checkIn);
  // One service per cart, so each cart has its own status (2 carts = 2 services)
  for (const g of a.carts) {
    const days = daysBetween(g.from, g.to);
    const qty = Math.max(1, g.qty);
    for (let n = 1; n <= qty; n++)
      add({
        key: qty > 1 ? `cart-${g.id}-${n}` : `cart-${g.id}`,
        name: qty > 1 ? t(`Extra golf cart (${n} of ${qty})`, `Carrito de golf adicional (${n} de ${qty})`) : t("Extra golf cart", "Carrito de golf adicional"),
        detail: t(`${g.size}-passenger · ${days} ${days === 1 ? "day" : "days"}`, `${g.size} pasajeros · ${days} ${days === 1 ? "día" : "días"}`),
        when: `${d(g.from)} → ${d(g.to)}`,
        sortDate: g.from,
        cost: GOLF_CARTS[season][g.size] * days,
        charge: true,
        cart: { size: g.size, from: g.from, to: g.to },
      });
  }

  // Celebrations
  for (const x of a.celebrations) {
    const prep = x.prepare.map((p) => { const e = CELEBRATION_EXTRAS.find((y) => y.key === p); return e ? (ES ? e.es : e.en) : p; }).join(", ");
    add({
      key: `cel-${x.id}`,
      name: `${t("Celebration", "Celebración")}: ${celebrationTitle(x, ES) || t("to be decided", "por definir")}`,
      detail: [prep, x.notes].filter(Boolean).join(" · ") || "—",
      when: d(x.date),
      sortDate: x.date,
      asked: [{ date: x.date, time: "" }],
      cost: null,
      charge: true,
    });
  }

  // Activities & reservations
  for (const x of a.activities) {
    const lbl = RESERVATION_LABELS[x.activity];
    const label = lbl ? (ES ? lbl.es : lbl.en) : x.activity;
    const slots = x.slots.filter((sl) => sl.date);
    add({
      key: `act-${x.id}`,
      name: x.option || label,
      detail: [x.option ? label : "", x.people ? `${x.people} ${String(x.people).trim() === "1" ? t("person", "persona") : t("people", "personas")}` : "", x.notes].filter(Boolean).join(" · ") || "—",
      when: x.flexible ? t("Any day", "Cualquier día") : slots.map((sl) => `${d(sl.date)}${sl.time ? ` ${slotTime(sl.time, ES)}` : ""}`).join(t(" or ", " o ")) || t("To be confirmed", "Por confirmar"),
      sortDate: slots[0]?.date || r.checkIn,
      asked: x.flexible ? [] : slots.map((sl) => ({ date: sl.date, time: sl.time || "" })),
      cost: null,
      charge: !RESTAURANT_MEAL[x.activity], // paid at the restaurant
    });
  }

  return out;
}

/**
 * Combine what the guest asked for now with what the concierge already has.
 * Keeps the concierge's status, cost, notes and charge; refreshes the description.
 * A request the guest removed disappears if nobody worked on it, or stays marked.
 */
// ─── Deposits ────────────────────────────────────────────────────────────────
/** Share of the price the guest pays in advance to book a supplier's service. */
export const DEPOSIT_PCT = 50;
/** Services booked with a supplier and charged to the guest need a deposit (not groceries, access cards or breakfasts). */
export const needsDeposit = (s: Pick<ConciergeService, "key" | "charge" | "cost" | "status" | "guestRemoved">) =>
  !!s.charge && !s.guestRemoved && !isOff(s.status) && !/^(grocery|access-cards|breakfast-|chef-menu|late-checkout)/.test(s.key);
export const depositOf = (s: Pick<ConciergeService, "cost" | "depositAmount">) =>
  s.depositAmount ?? (s.cost ? Math.round((s.cost * DEPOSIT_PCT) / 100) : 0);
export const DEPOSIT_LABEL: Record<string, string> = { requested: "Depósito pedido", accepted: "Aceptó · por pagar", paid: "Depósito recibido" };

/** A transfer whose vehicle changed (another size, or now shared): its price follows, unless the concierge wrote their own. */
function transferPrice(old: ConciergeService, f: Draft): Partial<ConciergeService> {
  if (!/^(arr|dep)-/.test(f.key)) return {};
  const vehicle = (x: string) => x.split(" · ")[0];
  if (vehicle(old.detail) === vehicle(f.detail)) return {};
  const listPrice = VEHICLES.some((v) => v.mxn === old.cost);
  if (!f.charge) return { charge: false, cost: listPrice ? null : old.cost };
  if (vehicle(old.detail) === "Vehículo compartido") return { charge: true, cost: old.cost ?? f.cost };
  return listPrice ? { cost: f.cost } : {};
}

export function mergeServices(existing: ConciergeService[], fresh: Draft[], opts: { markChanges?: boolean } = {}): ConciergeService[] {
  const today = new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10); // Punta Mita date
  const mark = !!opts.markChanges && existing.some((s) => s.source !== "manual");
  const byKey = new Map(existing.map((s) => [s.key, s]));
  const out: ConciergeService[] = [];
  const seen = new Set<string>();
  // Several carts used to be ONE service ("cart-<id>"); now each cart is its own ("cart-<id>-1", "-2"…).
  // The new ones start with the old one's status, notes and cost (split by carts).
  const splitCount = new Map<string, number>();
  for (const f of fresh) {
    const m = f.key.match(/^(cart-.+)-(\d+)$/);
    if (m) splitCount.set(m[1], (splitCount.get(m[1]) || 0) + 1);
  }
  for (const f of fresh) {
    seen.add(f.key);
    const old = byKey.get(f.key);
    const m = f.key.match(/^(cart-.+)-(\d+)$/);
    const parent = !old && m ? byKey.get(m[1]) : undefined;
    if (parent) seen.add(parent.key);
    if (old) {
      const changed = mark && (old.detail !== f.detail || (old.setDate ? old.guestWhen : old.when) !== f.when || old.name !== f.name);
      out.push({
        ...old, name: f.name, detail: f.detail, when: f.when, sortDate: f.sortDate, nameEn: f.nameEn, detailEn: f.detailEn, whenEn: f.whenEn, ...(f.cart ? { cart: f.cart } : {}), guestRemoved: false, ...(f.asked ? { asked: f.asked } : {}), ...transferPrice(old, f),
        // Already booked: the day and time stay; what the guest asks for now is kept next to it
        ...(old.setDate ? { guestWhen: f.when, guestWhenEn: f.whenEn, guestSortDate: f.sortDate, ...bookedText(old.setDate, old.setTime || "") } : {}),
        ...(changed ? { guestChangedAt: today, guestChangeKind: old.guestChangeKind === "added" ? ("added" as const) : ("changed" as const) } : {}),
      });
    }
    else if (parent)
      out.push({
        _key: randKey(),
        status: parent.status,
        notes: parent.notes,
        ...f,
        cost: parent.cost != null ? Math.round((parent.cost / (splitCount.get(m![1]) || 1)) * 100) / 100 : f.cost,
        charge: parent.charge,
      } as ConciergeService);
    else
      out.push({ _key: randKey(), status: "pending", notes: "", ...f, ...(mark ? { guestChangedAt: today, guestChangeKind: "added" } : {}) } as ConciergeService);
  }
  for (const s of existing) {
    if (seen.has(s.key)) continue;
    if (s.source === "manual") out.push(s);
    else if (s.status !== "pending" || s.notes.trim()) out.push({ ...s, guestRemoved: true });
  }
  return sortServices(out);
}

export const sortServices = (list: ConciergeService[]) =>
  [...list].sort((x, y) => (x.sortDate || "9").localeCompare(y.sortDate || "9"));

export function newManualService(date: string): ConciergeService {
  const k = randKey();
  return {
    _key: k,
    key: `manual-${k}`,
    source: "manual",
    name: "",
    detail: "Solicitado durante la estancia",
    when: "",
    sortDate: date,
    status: "pending",
    cost: null,
    notes: "",
    charge: true,
  };
}

/** Progress and the check-out total. */
/**
 * Included in the rent (breakfasts, the chef's menu, lunch/dinner prepared by the villa's cook at no extra cost):
 * the guest only chooses dishes and times. Not a service to coordinate, so no status in the panel;
 * they still go in the itinerary (dishes and time of each day).
 */
export const includedInRent = (s: { key: string; charge?: boolean }) =>
  s.key.startsWith("breakfast-") || s.key === "chef-menu" || (/^(lunch|dinner)-/.test(s.key) && !s.charge);

export function serviceTotals(list: ConciergeService[], addVat: boolean) {
  const active = list.filter((s) => !isOff(s.status) && !s.guestRemoved && !includedInRent(s));
  const confirmed = active.filter((s) => s.status === "confirmed");
  const charged = active.filter((s) => s.charge && (s.cost ?? 0) > 0);
  const subtotal = charged.reduce((n, s) => n + (s.cost ?? 0), 0);
  const vat = addVat ? Math.round(subtotal * (VAT_PCT / 100) * 100) / 100 : 0;
  return { active: active.length, confirmed: confirmed.length, charged: charged.length, subtotal, vat, total: subtotal + vat };
}

export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
