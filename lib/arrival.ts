import { MENU_ES } from "@/lib/villaDiningMenu";
import type { GroceryFamily } from "@/lib/groceryList";
import { choicesText, chosenName, cleanChoices, juiceText, openChoices, type Choices } from "@/lib/dishChoices";
// ─────────────────────────────────────────────────────────────
// Arrival form — shared types, prices and rules.
// Every price the guest sees lives here, so the form, the website and the
// itinerary always agree. Edit a number here and it changes everywhere.
// (16% VAT is charged on top of all prices.)
// ─────────────────────────────────────────────────────────────

export type PropertyType = "villa" | "estate";

/** One-way airport transfer, by vehicle. */
export const VEHICLES = [
  { key: "suburban", name: "Suburban", seats: 6, mxn: 2800 },
  { key: "sprinter", name: "Sprinter", seats: 11, mxn: 3800 },
  { key: "xlvan", name: "XL Van", seats: 18, mxn: 5600 },
] as const;
export type VehicleKey = (typeof VEHICLES)[number]["key"];

/** Club Punta Mita access card, per person. */
export const ACCESS_FEE = {
  adultUsd: 50, // over 13
  childUsd: 30, // ages 5–13
  servicePct: 15,
  vatPct: 16,
};

/** Grocery pre-stocking: fixed fee + % of the store receipts. */
export const GROCERY_FEE: Record<PropertyType, { mxn: number; pct: number }> = {
  villa: { mxn: 1200, pct: 15 },
  estate: { mxn: 2500, pct: 20 },
};
/** Fixed fee when the grocery list arrives less than 5 days before arrival (same %). Only where set. */
export const GROCERY_LATE_FEE: Partial<Record<PropertyType, number>> = { villa: 1400 };

/** Lunch or dinner preparation, per service. */
export const MEAL_PREP = { mxn: 5500, upToGuests: 10 };

/** Golf cart, per day. Low season May–October, high season November–April. */
export const GOLF_CARTS = {
  low: { "4": 1600, "6": 1800 },
  high: { "4": 1800, "6": 2200 },
} as const;
export type CartSize = "4" | "6";

export const VAT_PCT = 16;

/** Golf-cart seasons by arrival date: high Nov 1 – Apr 30, low May 1 – Oct 31. */
export const SEASON_LABEL = {
  high: { en: "high season (Nov 1 – Apr 30)", es: "temporada alta (1 nov – 30 abr)" },
  low: { en: "low season (May 1 – Oct 31)", es: "temporada baja (1 may – 31 oct)" },
} as const;

/** Earliest breakfast the cook can serve. */
export const BREAKFAST_EARLIEST = "8:45 am";

/**
 * Discover Punta Mita activities that are only ideas of what to do — guests go on
 * their own and don't book them through us (no third-party supplier). They're left
 * out of the arrival form's activity requests and listed as "no booking needed".
 * Use the activity's slug from lib/discoverPuntaMita.ts.
 */
export const INFO_ONLY_ACTIVITIES = new Set<string>([
  "punta-mita-beach-clubs",
  "party-beach-clubs",
  "other-beach-clubs",
  "punta-mita-seasonal-events-holidays",
  "signature-dinner-shows",
  "curated-nights-out",
  "sayulita-san-pancho-half-day-experiences",
  "la-cruz-bucerias-specialty-outings",
  // restaurants: booked with "Dinner reservation" (Reservations tab), naming the restaurant
  "punta-mita-fine-dining-oceanfront-restaurants",
]);

/** Discover entries that aren't activities at all (a service level), left out of the form entirely. */
export const HIDDEN_ACTIVITIES = new Set<string>(["full-stay-concierge-vip-hosting"]);

// ── What the guest fills in ──────────────────────────────────────────────

/** from / to: only for someone who stays part of the trip (YYYY-MM-DD, arrives / leaves). */
export type Person = { name: string; age: string; from?: string; to?: string };

export type Flight = {
  id: string;
  party: string; // family / last name
  airline: string;
  flight: string;
  date: string; // YYYY-MM-DD
  time: string; // as typed, e.g. "4:11 pm"
  people: number;
  vehicle: VehicleKey | "";
  intl: boolean; // departures: international (leave 3 h before) or domestic (2 h)
  carSeats: number;
  boosters: number;
  /** Private plane: no airline or flight number (often known only that day); time is approximate. */
  private?: boolean;
  /** Rides in the same vehicle as this other flight (its id), when they land (or are picked up) close together. See rideOf. */
  shareWith?: string;
  /** Anything for the driver or the way, e.g. "Stop at Costco". */
  note?: string;
};

/** A dish chosen for a meal. adults/children are only filled in when 2+ dishes of the same
 *  kind are chosen (0 and 0 = everyone eats it). Used to calculate ingredients. */
export type DishPick = {
  dish: string;
  adults: number;
  children: number;
  /** For dishes with something to choose (eggs or chicken…), see lib/dishChoices.ts. */
  choices?: Choices;
  /** How the group would like it, e.g. "add bacon", "with beans and tortillas". */
  note?: string;
};

/** Longest note the guest can write on a transfer, a meal or a dish. */
export const NOTE_MAX = 300;
/** A guest's note on one line (" · " and " | " separate things in our summaries). */
export const cleanNote = (v: unknown) =>
  typeof v === "string" ? v.replace(/\s*[\n·|]+\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX) : "";
/** "Note: stop at Costco" · "Nota: …" · "" without a note. */
export const noteText = (v: unknown, es = false) => {
  const n = cleanNote(v);
  return n ? `${es ? "Nota" : "Note"}: ${n}` : "";
};

/** Kinds of dish (savory, sweet, main, dessert) whose people add up to fewer than the group (of), written when the guide is sent. */
export type FewEat = { of: number; kinds: { k: string; n: number }[] };
const FEW_KIND: Record<string, { en: string; es: string }> = {
  savory: { en: "savory", es: "salado" }, sweet: { en: "sweet", es: "dulce" }, main: { en: "main dish", es: "plato fuerte" }, dessert: { en: "dessert", es: "postre" },
};
/** "only 7 of 9 people (savory)": so the cook knows it isn't a mistake. "" when everyone has a dish. */
export const fewText = (few: FewEat | undefined, es = false) =>
  (few?.kinds || []).map((x) => (es ? `solo ${x.n} de ${few!.of} personas (${FEW_KIND[x.k]?.es || x.k})` : `only ${x.n} of ${few!.of} people (${FEW_KIND[x.k]?.en || x.k})`)).join(", ");

/** out = the group said they won't have this meal at the villa (eating out, or not needed); then on is false. */
export type MealDay = {
  date: string;
  breakfast: { on: boolean; out?: boolean; time: string; savory: DishPick[]; sweet: DishPick[]; note?: string; few?: FewEat };
  lunch: { on: boolean; out?: boolean; time: string; dishes: DishPick[]; note?: string; few?: FewEat };
  dinner: { on: boolean; out?: boolean; time: string; dishes: DishPick[]; note?: string; few?: FewEat };
};

/** Most different dishes the cook can prepare per kind (one cook, limited kitchen equipment). */
export const MAX_DISHES = 2;

/** Older saved answers stored dishes as plain names ("" / string / string[]). */
export function toPicks(v: unknown): DishPick[] {
  const list = Array.isArray(v) ? v : v ? [v] : [];
  const out: DishPick[] = [];
  for (const x of list) {
    if (typeof x === "string") {
      if (x.trim()) out.push({ dish: x, adults: 0, children: 0 });
    } else if (x && typeof x === "object" && typeof (x as DishPick).dish === "string") {
      const p = x as DishPick;
      const choices = cleanChoices(p.dish, p.choices);
      out.push({ dish: p.dish, adults: Math.max(0, Number(p.adults) || 0), children: Math.max(0, Number(p.children) || 0), ...(choices ? { choices } : {}), ...(typeof p.note === "string" && p.note ? { note: p.note } : {}) });
    }
  }
  return out;
}

/** Brings any saved version of the answers' meals to the current shape. */
export function normalizeAnswers<T extends { meals?: unknown } | null | undefined>(a: T): T {
  if (!a || !Array.isArray(a.meals)) return a;
  const meals = (a.meals as Record<string, Record<string, unknown>>[]).map((m) => ({
    ...m,
    breakfast: { ...m.breakfast, savory: toPicks(m.breakfast?.savory), sweet: toPicks(m.breakfast?.sweet) },
    lunch: { ...m.lunch, dishes: toPicks(m.lunch?.dishes) },
    dinner: { ...m.dinner, dishes: toPicks(m.dinner?.dishes) },
  }));
  return { ...a, meals };
}

/** "Chilaquiles (green salsa, chicken; 3 adults, 1 child; note: add bacon)" — choices, counts and note only when the guest gave them. */
export function pickText(p: DishPick, es = false): string {
  const parts: string[] = [];
  if (p.adults) parts.push(`${p.adults} ${es ? (p.adults === 1 ? "adulto" : "adultos") : p.adults === 1 ? "adult" : "adults"}`);
  if (p.children) parts.push(`${p.children} ${es ? (p.children === 1 ? "niño" : "niños") : p.children === 1 ? "child" : "children"}`);
  const name = chosenName(p, es) || (es ? MENU_ES[p.dish]?.t || p.dish : p.dish);
  const note = noteText(p.note, es);
  const extra = [choicesText(p, es), parts.join(", "), note && note.charAt(0).toLowerCase() + note.slice(1)].filter(Boolean).join("; ");
  return extra ? `${name} (${extra})` : name;
}

export type DietNeed = { id: string; who: string; tags: string[]; notes: string };
export type GolfCart = { id: string; size: CartSize; qty: number; from: string; to: string };
export type Celebration = {
  id: string;
  date: string;
  /** One of CELEBRATION_KINDS (birthday, anniversary…); older answers don't have it */
  kind?: string;
  /** Who / what, e.g. "Kristen's 50th" */
  occasion: string;
  prepare: string[];
  notes: string;
};
export type ActivitySlot = { date: string; time: string };
export type ActivityRequest = {
  id: string;
  category: string; // e.g. "Ocean & Water"
  activity: string; // e.g. "Surf Experiences"
  option: string; // e.g. "Private Surf Lesson" (optional)
  flexible: boolean; // any day works
  slots: ActivitySlot[]; // preferred date/time options
  people: string;
  notes: string;
};

/** Own arrival / departure when the guest doesn't need our transfer. */
export type OwnFlight = { airline: string; flight: string; date: string; time: string; intl: boolean; private?: boolean };

/** "Delta 1948", or "Private flight" when the guest flies private. */
export const flightLabel = (f: { airline: string; flight: string; private?: boolean }, es = false) =>
  f.private ? (es ? "Vuelo privado" : "Private flight") : `${f.airline} ${f.flight}`.trim();

/** Things a guest traveling with a baby may need at the villa. */
export const BABY_ITEMS: { key: string; en: string; es: string }[] = [
  { key: "crib", en: "Crib / pack 'n play", es: "Cuna / corral" },
  { key: "high-chair", en: "High chair", es: "Silla periquera" },
  { key: "bathtub", en: "Baby bathtub", es: "Tina para bebé" },
  { key: "stroller", en: "Stroller", es: "Carriola" },
  { key: "monitor", en: "Baby monitor", es: "Monitor para bebé" },
];
/** Guests this age or younger count as babies (shows the baby items reminder). */
export const BABY_MAX_AGE = 3;

export type ArrivalAnswers = {
  main: { name: string; email: string; phone: string; address: string };
  people: Person[];
  /** Baby items requested (BABY_ITEMS keys) and anything else for the little ones. */
  babyItems?: string[];
  babyNotes?: string;
  transport: "" | "yes" | "no";
  /** With transport "no": arriving by plane on their own, or driving to Punta Mita. */
  ownMode: "" | "flight" | "car";
  arrivals: Flight[];
  departures: Flight[];
  /** With several flights: id of the one the main guest is on (check-in and check-out follow it, see lib/checkInOut.ts). */
  mainArrival?: string;
  mainDeparture?: string;
  ownArrival: OwnFlight;
  ownDeparture: OwnFlight;
  lateCheckout: { want: boolean; time: string };
  grocery: "" | "yes" | "no";
  diet: DietNeed[];
  meals: MealDay[];
  extraMeals: "" | "yes" | "no";
  carts: GolfCart[];
  celebrations: Celebration[];
  activities: ActivityRequest[];
  notes: string;
  /** Properties with a professional chef: what the group would like the chef to know. */
  chefNotes?: string;
  /** Juice served with every breakfast (JUICES keys in lib/dishChoices.ts), for villas with a cook. */
  juice?: string[];
  /** A breakfast of their own, the same every morning, not on our menu (villas with a cook). */
  breakfastRequest?: string;
  /** Meals where the guest said it's correct that not everyone has a dish, with those numbers ("2026-12-20|dinner|main:7/9"). */
  fewOk?: string[];
  /** The group will choose the dishes later (villas with a cook): the guide can be sent without them. */
  menuLater?: boolean;
  /** The group will choose celebrations & activities later. */
  activitiesLater?: boolean;
  confirmName: string;
  confirmed: boolean;
};

export type Reservation = {
  id: string;
  code: string;
  guestName: string;
  email?: string;
  phone?: string;
  villa: string;
  propertyType: PropertyType;
  checkIn: string; // YYYY-MM-DD
  checkOut: string;
  adults?: number | null; // from the booking
  children?: number | null;
  answers?: ArrivalAnswers | null;
  submittedAt?: string | null;
  /** The guest's unsent progress, saved on the server at each step. */
  draft?: { answers: ArrivalAnswers; step: number; updatedAt: string } | null;
  language?: string | null;
  /** What the rental includes, chosen by the concierge (see setupOf). */
  setup?: Partial<StaySetup> | null;
  /** Closed guide that the concierge opened again for the guest (see openFor). */
  guideOpen?: GuideOpen | null;
  /** The answers as the concierge last received them (first send, or the last daily summary of changes). */
  notifiedAnswers?: ArrivalAnswers | null;
  /** Payment link(s) for the deposit (pasted by the concierge, one per line), and the guest's acceptance of the cancellation policy. */
  depositLinks?: string | null;
  depositTermsAt?: string | null;
  depositTermsName?: string | null;
  /** Other families in the group who send their own grocery list (billed to the main guest). */
  groceryFamilies?: GroceryFamily[];
};

export const DIET_TAGS = [
  { key: "gluten-free", en: "Gluten-free", es: "Sin gluten" },
  { key: "dairy-free", en: "Dairy-free", es: "Sin lácteos" },
  { key: "nuts", en: "Nut allergy", es: "Alergia a nueces" },
  { key: "shellfish", en: "Shellfish allergy", es: "Alergia a mariscos" },
  { key: "vegetarian", en: "Vegetarian", es: "Vegetariano" },
  { key: "vegan", en: "Vegan", es: "Vegano" },
  { key: "pescatarian", en: "Pescatarian", es: "Pescetariano" },
  { key: "no-pork", en: "No pork", es: "Sin cerdo" },
];

export const CELEBRATION_KINDS = [
  { key: "birthday", en: "Birthday", es: "Cumpleaños" },
  { key: "anniversary", en: "Anniversary", es: "Aniversario" },
  { key: "honeymoon", en: "Honeymoon", es: "Luna de miel" },
  { key: "proposal", en: "Proposal", es: "Propuesta de matrimonio" },
  { key: "other", en: "Other", es: "Otra" },
];

/** "Birthday – Kristen's 50th" (kind and/or occasion, whichever the guest gave) */
export function celebrationTitle(x: Celebration, es = false): string {
  const k = CELEBRATION_KINDS.find((y) => y.key === x.kind);
  const kind = k && k.key !== "other" ? (es ? k.es : k.en) : "";
  return [kind, x.occasion.trim()].filter(Boolean).join(" – ");
}

/** Activity times of day (stored in English in a slot's time) */
export const TIMES_OF_DAY = [
  { key: "Morning", en: "Morning", es: "Mañana" },
  { key: "Afternoon", en: "Afternoon", es: "Tarde" },
  { key: "Evening", en: "Evening", es: "Noche" },
];
export const slotTime = (time: string, es = false) => {
  const k = TIMES_OF_DAY.find((y) => y.key === time);
  return k ? (es ? k.es.toLowerCase() : k.en.toLowerCase()) : time;
};

export const CELEBRATION_EXTRAS = [
  { key: "cake", en: "Cake", es: "Pastel" },
  { key: "decoration", en: "Decoration", es: "Decoración" },
  { key: "flowers", en: "Flowers", es: "Flores" },
  { key: "champagne", en: "Champagne", es: "Champagne" },
];

// ── Rules ────────────────────────────────────────────────────────────────

export const ageOf = (p: Person) => {
  const n = parseFloat(String(p.age).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Over 13 = adult access card; 5–13 = child card; under 5 = no card. */
export function groupCounts(people: Person[]) {
  let adults = 0, children = 0, under5 = 0, unknown = 0, carSeats = 0, boosters = 0;
  for (const p of people) {
    if (!p.name.trim() && !String(p.age).trim()) continue;
    const a = ageOf(p);
    if (a === null) { unknown++; continue; }
    if (a > 13) adults++;
    else if (a >= 5) children++;
    else under5++;
    if (a < 4) carSeats++;
    else if (a < 8) boosters++;
  }
  return { adults, children, under5, unknown, total: adults + children + under5 + unknown, carSeats, boosters };
}

/** Who has this meal at the villa: breakfast from the morning after they arrive to the day they leave;
 *  lunch and dinner from the day they arrive to the day before they leave. */
export const peopleAt = (people: Person[], date: string, meal: "breakfast" | "lunch" | "dinner") =>
  people.filter((p) => (meal === "breakfast" ? (!p.from || p.from < date) && (!p.to || p.to >= date) : (!p.from || p.from <= date) && (!p.to || p.to > date)));
/** "Dec 27 → Dec 30" for someone who stays part of the trip; "" for the whole stay. */
export const personDates = (p: Person, es = false) =>
  p.from || p.to ? [p.from ? `${es ? "del" : "from"} ${fmtDate(p.from, es)}` : "", p.to ? `${es ? (p.from ? "al" : "hasta el") : p.from ? "to" : "until"} ${fmtDate(p.to, es)}` : ""].filter(Boolean).join(" ") : "";

/** Estimated access cards, USD, with service fee and VAT. */
export function accessFeeUsd(people: Person[]) {
  const c = groupCounts(people);
  const base = c.adults * ACCESS_FEE.adultUsd + c.children * ACCESS_FEE.childUsd;
  return Math.round(base * (1 + ACCESS_FEE.servicePct / 100) * (1 + ACCESS_FEE.vatPct / 100) * 100) / 100;
}

export const vehicleFor = (people: number): VehicleKey =>
  (VEHICLES.find((v) => people <= v.seats) ?? VEHICLES[VEHICLES.length - 1]).key;

export const vehicleName = (k: string) => VEHICLES.find((v) => v.key === k)?.name ?? "";

export const seasonFor = (iso: string): "low" | "high" => {
  const m = Number(iso.slice(5, 7));
  return m >= 5 && m <= 10 ? "low" : "high";
};

/** "4:11 pm" → minutes after midnight, or null. */
export function parseTime(t: string): number | null {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?\s*$/i.exec(t || "");
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const ap = m[3]?.toLowerCase();
  if (ap === "p" && h < 12) h += 12;
  if (ap === "a" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export const fmtTime = (mins: number) => {
  const h = Math.floor(((mins % 1440) + 1440) % 1440 / 60);
  const m = ((mins % 60) + 60) % 60;
  const ap = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
};

/** Leave Punta Mita 3 h before an international flight, 2 h before a domestic one. */
export const pickupFor = (flightTime: string, intl = true) => {
  const t = parseTime(flightTime);
  return t === null ? "" : fmtTime(t - (intl ? 180 : 120));
};

// ── Shared rides: several flights of the same day in one vehicle ──
// It's the guest's choice, however long the wait (Francisco). The driver comes for the LAST flight: whoever lands
// earlier waits in the airport, not in the vehicle. On the way out everyone leaves in time for the first flight.
/** Up to this many minutes apart we say the flights are close together; further apart it can still be shared. */
export const SHARE_CLOSE = 60;
const MAX_SEATS = VEHICLES[VEHICLES.length - 1].seats;
/** Landing time of an arrival, or pickup time of a departure, in minutes; null when unknown. */
const rideMins = (f: Flight, dep: boolean): number | null => {
  const t = parseTime(f.time);
  if (t === null || !dep) return t;
  return f.private ? null : t - (f.intl ? 180 : 120);
};
const canRide = (x: Flight, y: Flight, dep: boolean) => {
  const p = rideMins(x, dep), q = rideMins(y, dep);
  return !!x.date && x.date === y.date && p !== null && q !== null;
};
/** The flight whose vehicle this one shares (always listed before it), or null when it has its own.
 *  A share that no longer works (another day, or a time erased) doesn't count. */
export function leadOf(list: Flight[], f: Flight, dep: boolean): Flight | null {
  if (!f.shareWith) return null;
  const at = list.findIndex((x) => x.id === f.id), i = list.findIndex((x) => x.id === f.shareWith);
  if (i < 0 || at < 0 || i >= at || leadOf(list, list[i], dep) || !canRide(list[i], f, dep)) return null;
  return list[i];
}
export type Ride = { lead: Flight; members: Flight[]; people: number; /** last landing, "" unknown */ landing: string; /** first pickup, "" unknown */ pickup: string };
/** Everyone in the same vehicle as this flight. */
export function rideOf(list: Flight[], f: Flight, dep: boolean): Ride {
  const lead = leadOf(list, f, dep) || f;
  const members = [lead, ...list.filter((x) => x.id !== lead.id && leadOf(list, x, dep)?.id === lead.id)];
  const mins = members.map((x) => rideMins(x, dep)).filter((x): x is number => x !== null);
  return {
    lead,
    members,
    people: members.reduce((n, x) => n + (x.people || 0), 0),
    landing: !dep ? (mins.length ? fmtTime(Math.max(...mins)) : lead.time) : "",
    pickup: dep && mins.length ? fmtTime(Math.min(...mins)) : "",
  };
}
/** Earlier flights in the list whose vehicle this one could share. */
export function shareOptions(list: Flight[], f: Flight, dep: boolean): Flight[] {
  if (rideOf(list, f, dep).lead.id === f.id && rideOf(list, f, dep).members.length > 1) return []; // others already ride with it
  const at = list.findIndex((x) => x.id === f.id);
  return list.slice(0, Math.max(0, at)).filter((x) => {
    if (leadOf(list, x, dep) || !canRide(x, f, dep)) return false;
    const others = rideOf(list, x, dep).members.filter((m) => m.id !== f.id).reduce((n, m) => n + m.people, 0);
    return others + f.people <= MAX_SEATS;
  });
}
/** Makes sure every shared vehicle has a seat for everyone in it. */
export const fitRides = (list: Flight[], dep: boolean): Flight[] =>
  list.map((f) => {
    const ride = rideOf(list, f, dep);
    if (ride.lead.id !== f.id || ride.members.length < 2) return f;
    const seats = VEHICLES.find((v) => v.key === f.vehicle)?.seats ?? 0;
    return seats >= ride.people ? f : { ...f, vehicle: vehicleFor(ride.people) };
  });
/** "shared with Johnson: 11 people in total" for the flight's transfer lines; "" when it doesn't share. */
export function sharedText(list: Flight[], f: Flight, dep: boolean, es = false): string {
  const ride = rideOf(list, f, dep);
  if (ride.members.length < 2) return "";
  const others = ride.members.filter((x) => x.id !== f.id).map((x) => x.party.trim() || flightLabel(x, es)).join(" + ");
  return es ? `compartido con ${others}: ${ride.people} personas en total` : `shared with ${others}: ${ride.people} people in total`;
}
const hm = (m: number) => [Math.floor(m / 60) ? `${Math.floor(m / 60)} h` : "", m % 60 ? `${m % 60} min` : ""].filter(Boolean).join(" ");
/** Extra time each group of the ride spends at the airport: until the last landing, or from being taken early to their flight. */
export function rideWaits(list: Flight[], f: Flight, dep: boolean): { flight: Flight; mins: number; text: string }[] {
  const ride = rideOf(list, f, dep);
  const mins = ride.members.map((x) => rideMins(x, dep));
  if (ride.members.length < 2 || mins.some((x) => x === null)) return [];
  const last = Math.max(...(mins as number[])), first = Math.min(...(mins as number[]));
  return ride.members
    .map((flight, i) => { const m = dep ? mins[i]! - first : last - mins[i]!; return { flight, mins: m, text: hm(m) }; })
    .filter((x) => x.mins > 0);
}
/** "driver arrives for the 4:05 pm flight, they wait at the airport about 2 h 45 min" for shared arrivals; "" otherwise. */
export function waitText(list: Flight[], f: Flight, es = false): string {
  const ride = rideOf(list, f, false);
  if (ride.members.length < 2 || !ride.landing) return "";
  const w = rideWaits(list, f, false).find((x) => x.flight.id === f.id);
  return es
    ? `el chofer llega para el vuelo de las ${ride.landing}${w ? `, esperan en el aeropuerto cerca de ${w.text}` : ""}`
    : `the driver comes for the ${ride.landing} flight${w ? `, they wait at the airport about ${w.text}` : ""}`;
}

/** About 1 h 30 from landing at PVR to the villa (immigration, bags, drive). */
export const VILLA_ARRIVAL_AFTER_LANDING = 90;
export const CHECK_OUT_TIME = "11:00 am";
export const CHECK_IN_TIME = "3:00 pm";
/** Flights after this time can ask for a late check-out. */
export const LATE_CHECKOUT_AFTER = 14 * 60;

export function villaArrivalWindow(landing: string) {
  const t = parseTime(landing);
  if (t === null) return null;
  const eta = t + VILLA_ARRIVAL_AFTER_LANDING;
  return { eta: fmtTime(eta), from: fmtTime(eta - 30), to: fmtTime(eta + 30) };
}

/** Arriving by car: the concierge waits 30 minutes before and after their estimated time. */
export function carArrivalWindow(time: string) {
  const t = parseTime(time);
  if (t === null) return null;
  return { eta: fmtTime(t), from: fmtTime(t - 30), to: fmtTime(t + 30) };
}

/** Managed villas include one 6-passenger golf cart in the rent. */
export const INCLUDED_CART_SEATS = 6;

/**
 * Suggested extra cart(s) for the group size, given the seats already included.
 * With an included cart one extra person still fits (e.g. 7 in a 6-seater with a child on a lap);
 * up to 4 more people → one 4-passenger; more → 6-passenger(s).
 */
export function cartSuggestion(total: number, included: number = INCLUDED_CART_SEATS): { size: CartSize; qty: number } | null {
  const rest = total - included;
  if (rest <= 0 || (included > 0 && rest <= 1)) return null;
  if (rest <= 4) return { size: "4", qty: 1 };
  return { size: "6", qty: Math.ceil(rest / 6) };
}

// ── What the rental includes (set by the concierge per reservation) ───────

export type KitchenStaff = "cook" | "chef" | "none";
export type StaySetup = {
  /** The concierge saved it (Mexican Reserve guides stay closed until then). */
  configured: boolean;
  /** Golf carts included in the rent, by size (e.g. one 6-passenger and one 4-passenger). */
  carts4: number;
  carts6: number;
  /** Who prepares the meals: the villa's cook (our dish menu), a professional chef (designs the menu), or nobody. */
  kitchen: KitchenStaff;
  /** Meal preparation included in the rent. */
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  /** Lunch or dinner can be added for a fee, besides the included meals. */
  extraMeals: boolean;
  /** Price per extra lunch or dinner (MXN); null = the concierge quotes it. */
  extraMealsMxn: number | null;
  /** Link to the chef's own menu (PDF or page), optional. */
  menuUrl: string;
  /** The property is inside Punta Mita (access cards, gate, golf carts). */
  puntaMita: boolean;
  /** Check-in from / check-out by, e.g. "3:00 pm" / "11:00 am" (same for every property; kept for older saves). */
  checkInTime: string;
  checkOutTime: string;
  /** The property's address and Google Maps link, for the guest's arrival email (properties we don't manage). */
  address: string;
  mapsUrl: string;
  /** Properties we don't manage: who the guest calls for a real emergency at night (their own maintenance). Optional; printed in the itinerary's House Notes. */
  emergencyName?: string;
  emergencyPhone?: string;
};

/** Beyond Traveling's managed villas: what every guide offered before per-rental setups existed. */
export const STANDARD_SETUP: StaySetup = {
  configured: true,
  carts4: 0,
  carts6: 1,
  kitchen: "cook",
  breakfast: true,
  lunch: false,
  dinner: false,
  extraMeals: true,
  extraMealsMxn: MEAL_PREP.mxn,
  menuUrl: "",
  puntaMita: true,
  checkInTime: CHECK_IN_TIME,
  checkOutTime: CHECK_OUT_TIME,
  address: "",
  mapsUrl: "",
};

/** Flights this long after check-out can ask for a late check-out (2 pm with an 11 am check-out). */
export const lateCheckoutAfter = (s: StaySetup) => (parseTime(s.checkOutTime) ?? parseTime(CHECK_OUT_TIME)!) + 180;

/** Remembered setups are kept per property name: "Kupuri 29" → "kupuri-29". */
export const villaKey = (villa: string) =>
  villa.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** Bookings of properties we don't manage (Mexican Reserve master): Booking ID starts with MR-. */
export const isPartnerBooking = (id: string) => /^(booking-)?MR-/i.test(id || "");

/** The setup a reservation uses: saved by the concierge, else the managed-villa standard. */
export function setupOf(r: { id: string; setup?: Partial<StaySetup> | null }): StaySetup {
  if (r.setup && r.setup.configured) return { ...STANDARD_SETUP, ...r.setup, configured: true };
  return isPartnerBooking(r.id) ? { ...STANDARD_SETUP, configured: false } : STANDARD_SETUP;
}

/** A Mexican Reserve booking whose services the concierge hasn't chosen yet. */
export const needsSetup = (r: { id: string; setup?: Partial<StaySetup> | null }) => !setupOf(r).configured;

export const cartSeats = (s: StaySetup) => (s.puntaMita ? s.carts4 * 4 + s.carts6 * 6 : 0);

/** "one 6-passenger golf cart" · "2 golf carts (one 6-passenger and one 4-passenger)" · "" when none. */
export function includedCartsText(s: StaySetup, es = false): string {
  if (!s.puntaMita) return "";
  const n = s.carts4 + s.carts6;
  if (!n) return "";
  const kind = (k: number, seats: number) =>
    !k ? "" : es ? `${k === 1 ? "uno" : k} de ${seats} pasajeros` : `${k === 1 ? "one" : k} ${seats}-passenger`;
  if (n === 1) return es ? `un carrito de golf de ${s.carts6 ? 6 : 4} pasajeros` : `one ${s.carts6 ? 6 : 4}-passenger golf cart`;
  const parts = [kind(s.carts6, 6), kind(s.carts4, 4)].filter(Boolean);
  if (parts.length === 1) return es ? `${n} carritos de golf de ${s.carts6 ? 6 : 4} pasajeros` : `${n} ${s.carts6 ? 6 : 4}-passenger golf carts`;
  return es ? `${n} carritos de golf (${parts.join(" y ")})` : `${n} golf carts (${parts.join(" and ")})`;
}

/** The meal is included in the rent. */
export const mealIncluded = (s: StaySetup, meal: "breakfast" | "lunch" | "dinner") => s.kitchen !== "none" && s[meal];

/** The guest can plan this meal: included, or (lunch/dinner) added for a fee when they said yes. */
export function mealOffered(s: StaySetup, a: { extraMeals?: string } | null | undefined, meal: "breakfast" | "lunch" | "dinner") {
  if (mealIncluded(s, meal)) return true;
  return meal !== "breakfast" && s.kitchen !== "none" && s.extraMeals && a?.extraMeals === "yes";
}

/** All dates from a to b, inclusive (YYYY-MM-DD). */
export function datesBetween(a: string, b: string): string[] {
  if (!a || !b) return [];
  const out: string[] = [];
  const d = new Date(`${a}T12:00:00`);
  const end = new Date(`${b}T12:00:00`);
  for (let i = 0; d <= end && i < 60; i++) {
    out.push(d.toISOString().slice(0, 10));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export const fmtDate = (iso: string, es = false, withYear = false) => {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString(es ? "es-MX" : "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });
};

export const mxn = (n: number) => `MXN ${n.toLocaleString("en-US")}`;

/** Empty answers for a reservation: meal days from the stay, main guest prefilled. */
export function blankAnswers(r: Reservation): ArrivalAnswers {
  const s = setupOf(r);
  const breakfastDays = mealIncluded(s, "breakfast") ? datesBetween(addDays(r.checkIn, 1), r.checkOut) : [];
  const lunchDinnerDays = datesBetween(r.checkIn, addDays(r.checkOut, -1));
  const allDays = Array.from(new Set([...datesBetween(r.checkIn, r.checkOut)]));
  return {
    main: { name: r.guestName || "", email: r.email || "", phone: r.phone || "", address: "" },
    people: Array.from({ length: Math.max(1, (r.adults || 0) + (r.children || 0) || 2) }, (_, i) => ({
      name: i === 0 ? r.guestName || "" : "",
      age: "",
    })),
    transport: "",
    ownMode: "",
    arrivals: [],
    departures: [],
    ownArrival: { airline: "", flight: "", date: r.checkIn, time: "", intl: true },
    ownDeparture: { airline: "", flight: "", date: r.checkOut, time: "", intl: true },
    lateCheckout: { want: false, time: "1:00 pm" },
    grocery: "",
    diet: [],
    meals: allDays.map((date) => ({
      date,
      breakfast: { on: breakfastDays.includes(date), time: "9:00 am", savory: [], sweet: [] },
      lunch: { on: mealIncluded(s, "lunch") && lunchDinnerDays.includes(date), time: "2:00 pm", dishes: [] },
      dinner: { on: mealIncluded(s, "dinner") && lunchDinnerDays.includes(date), time: "7:30 pm", dishes: [] },
    })),
    extraMeals: "",
    carts: [],
    celebrations: [],
    activities: [],
    notes: "",
    chefNotes: "",
    confirmName: "",
    confirmed: false,
  };
}

// ─── Decide later (menu / activities) ────────────────────────────────────────
// Guests often stop at the menu because they have to ask the rest of the group.
// They can send the guide without it and choose later, by this many days before
// arrival (time for the cook's ingredient list and the shopping).
export const PENDING_DEADLINE_DAYS = 7;
export const pendingDeadline = (r: { checkIn: string }) => addDays(r.checkIn, -PENDING_DEADLINE_DAYS);

/** The group left the dishes for later (villas with a cook, with at least one meal planned). */
export function menuPending(r: Reservation, a: ArrivalAnswers | null | undefined): boolean {
  if (!a?.menuLater || !Array.isArray(a.meals)) return false;
  const st = setupOf(r);
  if (st.kitchen !== "cook") return false;
  return normalizeAnswers(a).meals.some(
    (m) =>
      (m.breakfast.on && m.date !== r.checkIn && mealOffered(st, a, "breakfast")) ||
      (m.date !== r.checkOut && (["lunch", "dinner"] as const).some((ml) => m[ml].on && mealOffered(st, a, ml)))
  );
}

/** The villa's cook prepares breakfast at least one morning. */
function cookBreakfasts(r: Reservation, a: ArrivalAnswers | null | undefined): boolean {
  const st = setupOf(r);
  if (!a || !Array.isArray(a.meals) || st.kitchen !== "cook" || !mealOffered(st, a, "breakfast")) return false;
  return a.meals.some((m) => m.breakfast?.on && m.date !== r.checkIn);
}

export const BREAKFAST_REQUEST_MAX = 1200;
/** The group's own breakfast for every morning, on one line; "" when they didn't ask for one. */
export function specialBreakfast(r: Reservation, a: ArrivalAnswers | null | undefined): string {
  if (typeof a?.breakfastRequest !== "string" || !cookBreakfasts(r, a)) return "";
  return a.breakfastRequest.trim().replace(/([.,;:])\s*\n+\s*/g, "$1 ").replace(/\s*[\n·|]+\s*/g, ", ").replace(/\s+/g, " ").slice(0, BREAKFAST_REQUEST_MAX);
}

/** Breakfasts prepared by the villa's cook: the juice (orange or green) has to be chosen (unless they wrote their own breakfast). */
export const needsJuice = (r: Reservation, a: ArrivalAnswers | null | undefined): boolean => cookBreakfasts(r, a) && !specialBreakfast(r, a);

/** Chosen dishes that still need an option (eggs or chicken…), in date order. */
export function openDishes(r: Reservation, a: ArrivalAnswers | null | undefined): { date: string; meal: "breakfast" | "lunch" | "dinner"; pick: DishPick }[] {
  const st = setupOf(r);
  if (!a || !Array.isArray(a.meals) || st.kitchen !== "cook" || a.menuLater) return [];
  return normalizeAnswers(a).meals.flatMap((m) =>
    (["breakfast", "lunch", "dinner"] as const).flatMap((meal) => {
      if (!m[meal].on || !mealOffered(st, a, meal) || m.date === (meal === "breakfast" ? r.checkIn : r.checkOut)) return [];
      const list = meal === "breakfast" ? [...m.breakfast.savory, ...m.breakfast.sweet] : m[meal].dishes;
      return list.filter((p) => openChoices(p).length).map((pick) => ({ date: m.date, meal, pick }));
    })
  );
}

/** Meals included in the rent that the group won't have at the villa that day (the cook doesn't prepare them). */
export function mealsOut(r: Reservation, a: ArrivalAnswers | null | undefined, m: MealDay): ("breakfast" | "lunch" | "dinner")[] {
  const st = setupOf(r);
  return (["breakfast", "lunch", "dinner"] as const).filter(
    (meal) => !!a && !!m[meal]?.out && !m[meal].on && mealIncluded(st, meal) && m.date !== (meal === "breakfast" ? r.checkIn : r.checkOut)
  );
}

/** What the guest still has to decide after sending the guide. */
export function pendingItems(r: Reservation, a: ArrivalAnswers | null | undefined): ("menu" | "activities")[] {
  if (!a) return [];
  const out: ("menu" | "activities")[] = [];
  if (menuPending(r, a)) out.push("menu");
  if (a.activitiesLater) out.push("activities");
  return out;
}

// ─── Changes and cancellations (Dec 2026) ───────────────────────────────────
// The guide can be changed until 5 days before arrival; after that, changes go
// through the concierge. Services already requested or confirmed with a supplier
// can't be changed from the guide. Free cancellation until 48 h before the service,
// or 5 days before in high-demand weeks; after that the deposit is kept.

export const GUIDE_CLOSE_DAYS = 5;
export const guideCloseDate = (r: { checkIn: string }) => addDays(r.checkIn, -GUIDE_CLOSE_DAYS);
/** Today in Punta Mita (YYYY-MM-DD). */
export const mxToday = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
export const guideClosed = (r: { checkIn: string; id?: string }, today = mxToday()) => !String(r.id || "").startsWith("demo") && r.id !== "demo" && today > guideCloseDate(r);

/** Sections of the guide the concierge can open again once it's closed. step = its step in the guide. */
export const GUIDE_SECTIONS = [
  { key: "group", step: 1, en: "Your group", es: "Tu grupo" },
  { key: "transfers", step: 2, en: "Transfers", es: "Traslados" },
  { key: "meals", step: 3, en: "Allergies & meals", es: "Alergias y comidas" },
  { key: "carts", step: 4, en: "Golf carts", es: "Carritos de golf" },
  { key: "activities", step: 5, en: "Celebrations & activities", es: "Celebraciones y actividades" },
] as const;
export type GuideSection = (typeof GUIDE_SECTIONS)[number]["key"];
/** until = last day (included) the guest can make changes. */
export type GuideOpen = { sections: GuideSection[]; until: string; at: string; by?: string };
/** What the guest can change in a closed guide: some sections, "all" (they never sent it), or null (it stays closed).
 *  Also null while the guide isn't closed yet: then everything can be changed as usual. */
export function openFor(r: { id?: string; checkIn: string; submittedAt?: string | null; guideOpen?: GuideOpen | null }, today = mxToday()): GuideSection[] | "all" | null {
  const o = r.guideOpen;
  if (!o || !Array.isArray(o.sections) || !o.until || today > o.until || (r.id !== "demo" && !guideClosed(r, today))) return null;
  if (!r.submittedAt) return "all";
  const list = GUIDE_SECTIONS.map((x) => x.key).filter((k) => o.sections.includes(k));
  return list.length ? list : null;
}
const SECTION_FIELDS: Record<GuideSection, (keyof ArrivalAnswers)[]> = {
  group: ["people", "babyItems", "babyNotes"],
  transfers: ["transport", "ownMode", "arrivals", "departures", "mainArrival", "mainDeparture", "ownArrival", "ownDeparture", "lateCheckout"],
  // Not the grocery question: the shopping is already under way
  meals: ["diet", "meals", "extraMeals", "chefNotes", "juice", "breakfastRequest", "menuLater", "fewOk"],
  carts: ["carts"],
  activities: ["celebrations", "activities", "activitiesLater", "notes"],
};
/** The answers already sent, with only the open sections taken from the new ones. */
export function onlySections(prev: ArrivalAnswers, next: ArrivalAnswers, sections: GuideSection[]): ArrivalAnswers {
  const out = { ...prev, confirmName: next.confirmName, confirmed: next.confirmed } as Record<string, unknown>;
  for (const s of sections) for (const k of SECTION_FIELDS[s]) out[k] = next[k];
  return out as ArrivalAnswers;
}

/** Statuses that lock a service in the guide (the concierge already asked the supplier, or it's confirmed). */
export const LOCKED_STATUSES = ["requested", "confirmed"];

const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
/** Easter Sunday (Gregorian), UTC date. */
function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, month - 1, day));
}
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000);

/** High-demand weeks of a year: Thanksgiving, Christmas & New Year, Holy Week & Easter. */
export function highDemandRanges(y: number): { from: string; to: string; en: string; es: string }[] {
  const nov1 = new Date(Date.UTC(y, 10, 1));
  const thanksgiving = plus(nov1, ((4 - nov1.getUTCDay() + 7) % 7) + 21); // 4th Thursday of November
  const e = easter(y);
  return [
    { from: `${y - 1}-12-20`, to: `${y}-01-06`, en: "Christmas & New Year", es: "Navidad y Año Nuevo" },
    { from: iso(plus(e, -7)), to: iso(plus(e, 7)), en: "Holy Week & Easter", es: "Semana Santa y Pascua" },
    { from: iso(plus(thanksgiving, -5)), to: iso(plus(thanksgiving, 3)), en: "Thanksgiving", es: "Thanksgiving" },
    { from: `${y}-12-20`, to: `${y + 1}-01-06`, en: "Christmas & New Year", es: "Navidad y Año Nuevo" },
  ];
}
/** The high-demand week a date falls in, or null. */
export function highDemandOf(date: string) {
  const y = Number(date.slice(0, 4));
  return highDemandRanges(y).find((x) => date >= x.from && date <= x.to) || null;
}
/** Last day to cancel or change a service without losing the deposit. */
export function freeCancelUntil(serviceDate: string): { date: string; highDemand: boolean } {
  const hd = !!highDemandOf(serviceDate);
  return { date: addDays(serviceDate, hd ? -5 : -2), highDemand: hd };
}

/** Plain-text summary for the concierge (Sanity) and the guest's review step. */
/** Quick reservations (not Discover activities): key stored in the answers → label. */
export const RESERVATION_LABELS: Record<string, { en: string; es: string }> = {
  "Dinner reservation": { en: "Dinner reservation", es: "Reservación para cenar" },
  "Lunch reservation": { en: "Lunch reservation", es: "Reservación para comer" },
  "Tee time": { en: "Tee time", es: "Horario de golf" },
  "Tennis / padel / pickleball court": { en: "Tennis / padel / pickleball court", es: "Cancha de tenis / pádel / pickleball" },
};

/** Restaurant reservations and the meal they're for: the guest names the restaurant and pays there. */
export const RESTAURANT_MEAL: Record<string, "lunch" | "dinner" | undefined> = { "Dinner reservation": "dinner", "Lunch reservation": "lunch" };

export type ItinerarySection = { title: string; note?: string; items: string[] };
export type Itinerary = {
  lang: "en" | "es";
  guest: { label: string; value: string }[];
  stay: { villa: string; dates: string };
  sections: ItinerarySection[];
  confirmedBy: { label: string; value: string };
};

/** The guest's answers organized in sections, in English (concierge) or the guest's language. */
export function itinerary(r: Reservation, a: ArrivalAnswers, lang: "en" | "es" = "en"): Itinerary {
  const es = lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const d = (iso: string, withYear = false) => fmtDate(iso, es, withYear);
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const sections: ItinerarySection[] = [];
  const add = (title: string, items: string[], note?: string) => {
    if (items.length) sections.push({ title, items, ...(note ? { note } : {}) });
  };

  const guest = [
    { label: t("Main guest", "Huésped principal"), value: a.main.name },
    { label: t("Phone", "Teléfono"), value: a.main.phone },
    { label: t("Email", "Correo"), value: a.main.email },
    { label: t("Address", "Dirección"), value: a.main.address },
  ].filter((x) => x.value.trim());

  // Still to decide (sent without the menu / activities)
  const pend = pendingItems(r, a);
  if (pend.length) {
    const by = d(pendingDeadline(r));
    add(
      t("Still to decide", "Pendiente"),
      pend.map((p) =>
        p === "menu"
          ? t(`Menu: the group will choose the dishes by ${by}`, `Menú: el grupo elegirá los platillos a más tardar el ${by}`)
          : t(`Celebrations & activities: the group will add them by ${by}`, `Celebraciones y actividades: el grupo las agregará a más tardar el ${by}`)
      )
    );
  }

  // Group
  const c = groupCounts(a.people);
  add(
    t("Group", "Grupo"),
    [
      ...a.people.filter((p) => p.name.trim()).map((p, i) => `${i + 1}. ${p.name}${p.age ? ` (${p.age})` : ""}${personDates(p, es) ? ` – ${personDates(p, es)}` : ""}`),
      ...(setupOf(r).puntaMita ? [`${t("Access cards (estimate)", "Tarjetas de acceso (estimado)")}: USD ${accessFeeUsd(a.people).toFixed(2)}`] : []),
    ],
    es
      ? `${n(c.adults, "adulto mayor de 13", "adultos mayores de 13")}, ${n(c.children, "niño de 5 a 13", "niños de 5 a 13")}, ${n(c.under5, "menor de 5", "menores de 5")}`
      : `${n(c.adults, "adult", "adults")} over 13, ${n(c.children, "child", "children")} 5–13, ${c.under5} under 5`
  );

  // Baby items
  const babyLines = [
    ...(a.babyItems || []).map((k) => { const b = BABY_ITEMS.find((x) => x.key === k); return b ? (es ? b.es : b.en) : k; }),
    ...(a.babyNotes?.trim() ? [a.babyNotes.trim()] : []),
  ];
  add(t("Baby items", "Artículos para bebé"), babyLines);

  // Transfers / arrival
  const kind = (intl: boolean) => (intl ? t("international", "internacional") : t("domestic", "nacional"));
  const flightLines = (list: Flight[], departure: boolean) =>
    list.map((f) => {
      const extras = [
        f.carSeats ? `${f.carSeats} ${t("car seat(s)", "silla(s) para auto")}` : "",
        f.boosters ? `${f.boosters} ${t("booster(s)", "booster(s)")}` : "",
      ].filter(Boolean).join(", ");
      const ride = rideOf(list, f, departure);
      const pickup = f.private ? null : ride.pickup;
      const own = ride.lead.id === f.id;
      return (
        `${d(f.date)} · ${f.party} · ${flightLabel(f, es)} ${f.time ? (f.private ? "~" : `${t("at", "a las")} `) + f.time : t("· time to be confirmed", "· hora por confirmar")} · ${f.people} ${f.people === 1 ? t("person", "persona") : t("people", "personas")} · ${[own ? vehicleName(f.vehicle) : "", sharedText(list, f, departure, es), departure ? "" : waitText(list, f, es)].filter(Boolean).join(" · ")}` +
        (departure && !f.private ? ` · ${kind(f.intl)}${pickup ? ` · ${t("pickup", "recogida")} ${pickup}` : ""}` : "") +
        (extras ? ` · ${extras}` : "") +
        (cleanNote(f.note) ? ` · ${noteText(f.note, es)}` : "")
      );
    });
  if (a.transport === "yes") {
    add(t("Airport transfers · arrivals", "Traslados · llegadas"), flightLines(a.arrivals, false));
    add(t("Airport transfers · departures", "Traslados · salidas"), flightLines(a.departures, true));
  }
  if (a.transport === "no") {
    const o = a.ownArrival, dep = a.ownDeparture;
    const items: string[] = [];
    if (a.ownMode === "car") {
      const w = carArrivalWindow(o.time);
      if (o.time) items.push(`${t("Arriving by car", "Llegada en auto")}: ${d(o.date)} ~${o.time}` + (w ? ` (${t("concierge waits", "el concierge espera de")} ${w.from}–${w.to})` : ""));
      if (dep.time) items.push(`${t("Leaving the villa", "Salida de la villa")}: ${d(dep.date)} ${dep.time}`);
      add(t("Arrival · no transfers (by car)", "Llegada · sin traslados (en auto)"), items.length ? items : ["—"]);
    } else {
      const w = villaArrivalWindow(o.time);
      if (o.flight || o.time || o.private)
        items.push(
          `${t("Arrival flight", "Vuelo de llegada")}: ${d(o.date)} · ${flightLabel(o, es)} ${t("lands", "aterriza")} ${o.time ? (o.private ? "~" : "") + o.time : t("· time to be confirmed", "· hora por confirmar")}` +
            (w ? ` · ${t("expected at the villa", "llegada estimada a la villa")} ~${w.eta} (${t("concierge waits", "el concierge espera de")} ${w.from}–${w.to})` : "")
        );
      if (dep.flight || dep.time || dep.private)
        items.push(`${t("Departure flight", "Vuelo de salida")}: ${d(dep.date)} · ${flightLabel(dep, es)} ${dep.time ? (dep.private ? "~" : `${t("at", "a las")} `) + dep.time : t("· time to be confirmed", "· hora por confirmar")}${dep.private ? "" : ` (${kind(dep.intl)})`}`);
      add(t("Arrival · no transfers (own transportation)", "Llegada · sin traslados (transporte propio)"), items.length ? items : ["—"]);
    }
  }
  if (a.lateCheckout?.want)
    add(t("Late check-out", "Salida tardía"), [t(`Requested until ${a.lateCheckout.time} (to be confirmed)`, `Solicitada hasta las ${a.lateCheckout.time} (por confirmar)`)]);

  // Food
  add(t("Grocery pre-stocking", "Despensa antes de llegar"), [
    a.grocery === "yes" ? t("Yes – send the grocery link", "Sí – enviar el enlace de despensa") : a.grocery === "no" ? "No" : "—",
  ]);
  add(
    t("Allergies & diet", "Alergias y dieta"),
    a.diet.map((x) => `${x.who || "?"}: ${[...x.tags.map((tg) => { const k = DIET_TAGS.find((y) => y.key === tg); return k ? (es ? k.es : k.en) : tg; }), x.notes].filter(Boolean).join(", ")}`)
  );
  const mealLines: string[] = [];
  const special = specialBreakfast(r, a);
  if (special) mealLines.push(`${t("Special breakfast, every morning", "Desayuno especial, todas las mañanas")}: ${special}`);
  if (needsJuice(r, a) && juiceText(a.juice)) mealLines.push(`${t("With every breakfast", "Con cada desayuno")}: ${juiceText(a.juice, es)}`);
  const picks = (list: DishPick[]) => list.map((p) => pickText(p, es)).join(", ");
  const st = setupOf(r);
  const chef = st.kitchen === "chef";
  const cook = st.kitchen === "cook";
  for (const m of normalizeAnswers(a).meals) {
    const parts: string[] = [];
    const bOn = m.breakfast.on && m.date !== r.checkIn && mealOffered(st, a, "breakfast");
    const lOn = m.lunch.on && m.date !== r.checkOut && mealOffered(st, a, "lunch");
    const dOn = m.dinner.on && m.date !== r.checkOut && mealOffered(st, a, "dinner");
    const tbd = cook && a.menuLater ? ` – ${t("dishes to be chosen", "platillos por elegir")}` : "";
    const fewOf = (v?: FewEat) => (cook && !a.menuLater && fewText(v, es) ? ` – ${fewText(v, es)}` : "");
    const noteOf = (v?: string) => (cook && cleanNote(v) ? ` – ${noteText(v, es)}` : "");
    if (bOn && chef) parts.push(`${t("Breakfast", "Desayuno")} ${m.breakfast.time}`);
    else if (bOn)
      parts.push(
        `${t("Breakfast", "Desayuno")} ${m.breakfast.time}${m.breakfast.savory.length ? ` – ${t("savory", "salado")}: ${picks(m.breakfast.savory)}` : ""}${m.breakfast.sweet.length ? ` – ${t("sweet", "dulce")}: ${picks(m.breakfast.sweet)}` : ""}${!m.breakfast.savory.length && !m.breakfast.sweet.length ? tbd : ""}${fewOf(m.breakfast.few)}${noteOf(m.breakfast.note)}`
      );
    if (lOn) parts.push(`${t("Lunch", "Comida")} ${m.lunch.time}${m.lunch.dishes.length ? ` – ${picks(m.lunch.dishes)}` : tbd}${fewOf(m.lunch.few)}${noteOf(m.lunch.note)}`);
    if (dOn) parts.push(`${t("Dinner", "Cena")} ${m.dinner.time}${m.dinner.dishes.length ? ` – ${picks(m.dinner.dishes)}` : tbd}${fewOf(m.dinner.few)}${noteOf(m.dinner.note)}`);
    for (const meal of mealsOut(r, a, m)) parts.push(`${{ breakfast: t("Breakfast", "Desayuno"), lunch: t("Lunch", "Comida"), dinner: t("Dinner", "Cena") }[meal]}: ${t("not at the villa", "fuera de la villa")}`);
    if (parts.length) mealLines.push(`${d(m.date)}: ${parts.join(" | ")}`);
  }
  add(
    t("Meals", "Comidas"),
    mealLines,
    chef ? t("prepared by the chef", "preparadas por el chef") : pend.includes("menu") ? t(`menu pending · by ${d(pendingDeadline(r))}`, `menú pendiente · a más tardar el ${d(pendingDeadline(r))}`) : undefined
  );
  if (chef && a.chefNotes?.trim()) add(t("For the chef", "Para el chef"), a.chefNotes.split("\n").map((l) => l.trim()).filter(Boolean));

  // Extras
  add(
    t("Extra golf carts", "Carritos de golf adicionales"),
    a.carts.map((g) => `${g.qty} × ${g.size} ${t("passengers", "pasajeros")} · ${d(g.from)} → ${d(g.to)}`),
    cartSeats(st) ? t(`includes ${includedCartsText(st)}`, `incluye ${includedCartsText(st, true)}`) : t("no golf cart included", "sin carrito incluido")
  );
  add(
    t("Celebrations", "Celebraciones"),
    a.celebrations.map(
      (x) =>
        `${d(x.date)} · ${celebrationTitle(x, es) || t("Celebration", "Celebración")}${
          x.prepare.length ? ` · ${t("prepare", "preparar")}: ${x.prepare.map((p) => { const k = CELEBRATION_EXTRAS.find((e) => e.key === p); return k ? (es ? k.es : k.en) : p; }).join(", ")}` : ""
        }${x.notes ? ` · ${x.notes}` : ""}`
    )
  );
  add(
    t("Activities & reservations", "Actividades y reservaciones"),
    a.activities.map((x) => {
      const when = x.flexible
        ? t("any day", "cualquier día")
        : x.slots.filter((sl) => sl.date).map((sl) => `${d(sl.date)}${sl.time ? ` ${slotTime(sl.time, es)}` : ""}`).join(t(" or ", " o ")) || t("dates to confirm", "fechas por confirmar");
      const act = RESERVATION_LABELS[x.activity] ? (es ? RESERVATION_LABELS[x.activity].es : RESERVATION_LABELS[x.activity].en) : x.activity;
      return `${x.option || act}${x.option ? ` (${act})` : ""} · ${when}${x.people ? ` · ${x.people} ${String(x.people).trim() === "1" ? t("person", "persona") : t("people", "personas")}` : ""}${x.notes ? ` · ${x.notes}` : ""}`;
    })
  );
  if (a.notes.trim()) add(t("Other notes", "Otras notas"), [a.notes.trim()]);

  return {
    lang,
    guest,
    stay: { villa: r.villa, dates: `${d(r.checkIn, true)} → ${d(r.checkOut, true)}` },
    sections,
    confirmedBy: { label: t("Confirmed by", "Confirmado por"), value: a.confirmName },
  };
}

/**
 * Plain-text summary of the guest's answers. English for the concierge (Sanity);
 * the guest's own language on the review screen.
 */
export function summarize(r: Reservation, a: ArrivalAnswers, lang: "en" | "es" = "en"): string {
  const it = itinerary(r, a, lang);
  const L: string[] = [];
  it.guest.forEach((g, i) => L.push(i === 0 ? `${g.label.toUpperCase()}: ${g.value}` : `${g.label}: ${g.value}`));
  L.push(`${it.stay.villa} · ${it.stay.dates}`);
  for (const sec of it.sections) {
    L.push("", `${sec.title.toUpperCase()}${sec.note ? ` (${sec.note})` : ""}`);
    sec.items.forEach((x) => L.push(/^\d+\. /.test(x) ? x : `- ${x}`));
  }
  L.push("", `${it.confirmedBy.label}: ${it.confirmedBy.value}`);
  return L.join("\n");
}

/** Small random id for list rows. */
export const rid = () => Math.random().toString(36).slice(2, 9);

/** A demo reservation, so the form can be tried at /arrival/demo before setup. */
export const DEMO_RESERVATION: Reservation = {
  id: "demo",
  code: "demo",
  guestName: "Alex Johnson",
  email: "",
  phone: "",
  villa: "Villa Brezza",
  propertyType: "villa",
  checkIn: "2026-12-19",
  checkOut: "2026-12-26",
  answers: null,
  submittedAt: null,
};
