// Sample reservations so the concierge panel can be previewed locally
// (npm run dev) before Sanity and Google sign-in are set up. Never saved.
import type { PanelReservation, RememberedSetup } from "@/lib/concierge";
import { STANDARD_SETUP } from "@/lib/arrival";
import type { ConciergeService } from "@/lib/conciergeServices";
import type { CartFleetData, CartUnit } from "@/lib/golfCarts";

const svc = (key: string, name: string, detail: string, when: string, sortDate: string, status: ConciergeService["status"], cost: number | null, notes = "", charge = true): ConciergeService => ({
  _key: key, key, source: "guide", name, detail, when, sortDate, status, cost, notes, charge,
  ...(EN[name] ? { nameEn: EN[name] } : {}),
});
const EN: Record<string, string> = {
  "Traslado de llegada": "Arrival transfer", "Traslado de salida": "Departure transfer", "Carrito de golf adicional": "Extra golf cart",
  "Despensa antes de llegar": "Grocery pre-stocking", "Cena en la villa": "Dinner at the villa", "Celebración: Cumpleaños": "Celebration: Birthday",
};

const base = (id: string, guestName: string, villa: string, checkIn: string, checkOut: string, extra: Partial<PanelReservation>): PanelReservation => ({
  id, code: "demo", guestName, villa, checkIn, checkOut, propertyType: "villa", email: "guest@example.com", phone: "+1 555 000 0000",
  adults: 4, children: 2, answers: null, submittedAt: null, draft: null, language: "en",
  services: [], generalNotes: "", addVat: true, reminders: [], summary: "", draftLang: "", createdAt: "2026-10-20T10:00:00Z",
  archived: false, archivedAt: "", archivedBy: "", grocery: null,
  ...extra,
});

export const DEMO_PANEL: PanelReservation[] = [
  // Mexican Reserve bookings (properties we don't manage): the guide waits for the concierge's setup.
  // La Punta 15 has nothing saved yet; Kupuri 29 was set up for an earlier guest (see DEMO_VILLA_SETUPS).
  base("booking-MR-0001", "Laura Méndez", "La Punta 15", "2027-01-10", "2027-01-17", { adults: 6, children: 1 }),
  base("booking-MR-0002", "Daniel Brooks", "Kupuri 29", "2027-02-14", "2027-02-21", { adults: 8, children: 2 }),
  base("booking-BK-0052", "Alex Johnson", "Villa Brezza", "2026-12-19", "2026-12-26", {
    submittedAt: "2026-11-03T15:00:00Z",
    // Pending emails (local preview of the panel's "Pendientes por correo")
    followupItems: [
      { _key: "f1", text: "Quiere llegar a la 1 pm en lugar de 3:45 pm", askedOn: "Dom 20 Dic", source: "email", createdAt: "2026-12-20T15:00:00Z", status: "open", by: "Correo del huésped", at: "2026-12-20T15:00:00Z", history: [{ _key: "h1", status: "open", by: "Correo del huésped", at: "2026-12-20T15:00:00Z" }] },
      { _key: "f2", text: "Cena en Tuna Blanca el 23 de Dic para 6 personas", askedOn: "Vie 18 Dic", source: "email", createdAt: "2026-12-18T17:00:00Z", status: "waiting", by: "Paloma", at: "2026-12-19T16:00:00Z", history: [{ _key: "h2", status: "open", by: "Correo del huésped", at: "2026-12-18T17:00:00Z" }, { _key: "h3", status: "waiting", by: "Paloma", at: "2026-12-19T16:00:00Z" }] },
      { _key: "f3", text: "¿La villa tiene cuna?", askedOn: "Jue 17 Dic", source: "email", createdAt: "2026-12-17T17:00:00Z", status: "resolved", by: "Correo de concierge@", at: "2026-12-18T15:00:00Z", history: [{ _key: "h4", status: "open", by: "Correo del huésped", at: "2026-12-17T17:00:00Z" }, { _key: "h5", status: "resolved", by: "Correo de concierge@", at: "2026-12-18T15:00:00Z" }] },
    ],
    // Two families in the villa: the main guest's list, plus the other family's (billed to Alex)
    grocery: {
      list: {
        items: [
          { id: "d1", cat: "Dairy", catEs: "Lácteos", name: "Whole milk", nameEs: "Leche entera", qty: 2, unit: "liters", unitEs: "litros", note: "" },
          { id: "d2", cat: "Dairy", catEs: "Lácteos", name: "Greek yogurt", nameEs: "Yogurt griego", qty: 4, unit: "cups", unitEs: "vasos", note: "" },
          { id: "f1", cat: "Fruit", catEs: "Fruta", name: "Bananas", nameEs: "Plátanos", qty: 1, unit: "bunch", unitEs: "racimo", note: "" },
          { id: "b1", cat: "Drinks", catEs: "Bebidas", name: "Sparkling water", nameEs: "Agua mineral", qty: 12, unit: "bottles", unitEs: "botellas", note: "Topo Chico" },
        ],
        party: "4 adultos, 2 niños", allergies: "", requests: "", lang: "en",
      },
      sentAt: "2026-12-08T18:00:00Z", firstAt: "2026-12-08T18:00:00Z", times: 1,
    },
    groceryFamilies: [
      {
        _key: "fam1", code: "demo", name: "Megan Carter", email: "megan@example.com", phone: "+1 555 111 2222", lang: "en", addedAt: "2026-12-05T15:00:00Z",
        listJson: JSON.stringify({
          items: [
            { id: "c1", cat: "Breakfast", catEs: "Desayuno", name: "Oatmeal", nameEs: "Avena", qty: 1, unit: "box", unitEs: "caja", note: "" },
            { id: "c2", cat: "Snacks", catEs: "Botanas", name: "Tortilla chips", nameEs: "Totopos", qty: 3, unit: "bags", unitEs: "bolsas", note: "" },
            { id: "c3", cat: "Drinks", catEs: "Bebidas", name: "Almond milk", nameEs: "Leche de almendra", qty: 2, unit: "liters", unitEs: "litros", note: "Sin azúcar" },
          ],
          party: "2 adultos, 1 niño", allergies: "Uno de los niños: alergia a nueces", requests: "", lang: "en",
        }),
        sentAt: "2026-12-10T17:00:00Z", firstAt: "2026-12-10T17:00:00Z", times: 1,
      },
      { _key: "fam2", code: "demo", name: "Rob Ellis", email: "", phone: "+1 555 333 4444", lang: "en", addedAt: "2026-12-12T15:00:00Z" },
    ],
    generalNotes: "El cumpleaños es de la mamá (Linda), sorpresa: no mencionarlo por WhatsApp.",
    reminders: [{ _key: "r1", at: "2026-10-27T16:00:00Z", kind: "before-14", by: "automático" }],
    summary: "MAIN GUEST: Alex Johnson\nPhone: +1 555 000 0000\nEmail: guest@example.com\nVilla Brezza · Sat, Dec 19, 2026 → Sat, Dec 26, 2026\n\nGROUP (4 adults over 13, 2 children 5–13, 0 under 5)\n…",
    services: [
      svc("arr-1", "Traslado de llegada", "Suburban · 6 personas · Delta 1948 · Johnson", "sáb 19 dic · aterriza 3:45 pm", "2026-12-19", "confirmed", 2800, "Chofer: Luis"),
      svc("access-cards", "Tarjetas de acceso Club Punta Mita", "4 adultos, 2 niños de 5 a 13 · estimado USD 266.80", "sáb 19 dic", "2026-12-19", "requested", null),
      svc("cart-1", "Carrito de golf adicional", "1 × 4 pasajeros · 7 días", "sáb 19 dic → sáb 26 dic", "2026-12-19", "confirmed", 12600),
      svc("grocery", "Despensa antes de llegar", "Tarifa MXN 1,200 + 15%, más el costo de la despensa", "vie 18 dic", "2026-12-18", "requested", 1380),
      svc("dinner-2026-12-22", "Cena en la villa", "Grilled Fish, Guacamole", "mar 22 dic · 7:30 pm", "2026-12-22", "requested", 5500),
      svc("act-1", "Yate privado", "Private Yacht, Sailing & Marietas Days · 6 personas · Pedir 2 cotizaciones", "lun 21 dic o mié 23 dic", "2026-12-21", "pending", null),
      svc("act-2", "Reservación para cenar", "6 personas · Café des Artistes", "mié 23 dic 8:00 pm", "2026-12-23", "confirmed", null, "Pagan en el restaurante", false),
      svc("cel-1", "Celebración: Cumpleaños", "Pastel, Decoración", "jue 24 dic", "2026-12-24", "pending", 950),
      svc("dep-1", "Traslado de salida", "Suburban · 6 personas · Delta 2010 sale 3:30 pm · internacional", "sáb 26 dic · recoger 12:30 pm", "2026-12-26", "pending", 2800),
      svc("late-checkout", "Salida tardía", "Hasta las 1:00 pm (solicitud)", "sáb 26 dic", "2026-12-26", "unavailable", null, "Entran huéspedes ese día", false),
    ],
  }),
  base("booking-BK-0045", "Abby Tabel", "Villa Amore – Iyari B13", "2026-12-20", "2026-12-27", {
    draft: { answers: null as never, step: 3, updatedAt: "2026-11-20T18:00:00Z" },
    draftLang: "en",
  }),
  base("booking-BK-0055", "Familia Ortega", "Las Palmas 28", "2026-12-27", "2027-01-03", {
    language: "es",
    reminders: [
      { _key: "r2", at: "2026-12-13T16:00:00Z", kind: "before-14", by: "automático" },
      { _key: "r3", at: "2026-12-20T16:00:00Z", kind: "before-7", by: "automático" },
    ],
  }),
  base("booking-BK-0049", "Hye Lee", "Villa Amore – Iyari B13", "2026-11-20", "2026-11-28", {
    submittedAt: "2026-11-10T15:00:00Z",
    services: [
      svc("arr-x", "Traslado de llegada", "Suburban · 6 personas", "vie 20 nov · aterriza 2:00 pm", "2026-11-20", "confirmed", 2800),
      svc("cart-x", "Carrito de golf adicional", "1 × 6 pasajeros · 8 días", "vie 20 nov → sáb 28 nov", "2026-11-20", "confirmed", 17600),
    ],
  }),
];

/** Sample remembered setup (local preview only). */
export const DEMO_VILLA_SETUPS: Record<string, RememberedSetup> = {
  "kupuri-29": {
    villa: "Kupuri 29",
    updatedAt: "2026-11-28T18:00:00Z",
    updatedBy: "concierge@beyondtravelingmx.com",
    setup: { ...STANDARD_SETUP, carts4: 1, carts6: 1, kitchen: "chef", breakfast: true, lunch: false, dinner: true, extraMeals: true, extraMealsMxn: null, checkInTime: "4:00 pm", checkOutTime: "12:00 pm" },
  },
};

/** Sample extra-cart requests for the "Carritos" tab (local preview only). */
const unit = (id: string, guest: string, villa: string, from: string, to: string, size: "4" | "6", n: number, of: number, amount: number, status: CartUnit["status"] = "pending", manual = false): CartUnit => {
  const key = manual ? `manual-cart-${id}-${n}` : of > 1 ? `cart-r${id}-${n}` : `cart-r${id}`;
  return {
    unit: `booking-${id}|${key}`, reservationId: `booking-${id}`, bookingId: id, serviceKey: key,
    guest, villa, from, to, days: Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000), size, n, of, amount, status, manual,
  };
};
export const DEMO_CART_UNITS: CartUnit[] = [
  unit("BK-0052", "Alex Johnson", "Villa Brezza", "2026-12-19", "2026-12-26", "4", 1, 1, 12600, "confirmed"),
  unit("BK-0055", "Familia Ortega", "Las Palmas 28", "2026-12-27", "2027-01-03", "6", 1, 2, 15400),
  unit("BK-0055", "Familia Ortega", "Las Palmas 28", "2026-12-27", "2027-01-03", "6", 2, 2, 15400),
  unit("BK-0060", "Sarah Kim", "Casa Paraíso - PF A1", "2026-12-28", "2027-01-02", "4", 1, 1, 9000),
  unit("MR-0001", "Laura Méndez", "La Punta 15", "2027-01-10", "2027-01-17", "4", 1, 1, 12600),
  unit("BK-0061", "Tom Becker", "Villa Llamas - PFGV1", "2027-01-15", "2027-01-20", "6", 1, 1, 11000),
  unit("BK-0045", "Abby Tabel", "Villa Amore – Iyari B13", "2026-12-22", "2026-12-26", "6", 1, 1, 8800, "requested", true),
];
export const DEMO_CART_FLEET: CartFleetData = {
  assignments: [{ _key: "a1", unit: "booking-BK-0052|cart-rBK-0052", cart: "c1", by: "concierge@beyondtravelingmx.com", at: "2026-12-10T16:00:00Z" }],
  blocks: [{ _key: "b1", cart: "c2", from: "2027-01-05", to: "2027-01-07", reason: "Servicio de baterías" }],
};
