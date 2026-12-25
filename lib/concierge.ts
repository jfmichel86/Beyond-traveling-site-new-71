// ─────────────────────────────────────────────────────────────
// Concierge data (reservations and guests' arrival-form answers).
// Kept in a PRIVATE Sanity dataset ("concierge"), separate from the public
// "production" dataset the website reads, because it holds guests' personal
// details. Only the server can read or write it, with SANITY_CONCIERGE_TOKEN
// (set in Vercel → Settings → Environment Variables). Never use this file
// from a "use client" component.
// ─────────────────────────────────────────────────────────────

import { SANITY_PROJECT_ID } from "@/lib/sanity";
import type { ArrivalAnswers, GuideOpen, Reservation, StaySetup } from "@/lib/arrival";
import { normalizeAnswers, villaKey } from "@/lib/arrival";
import type { ConciergeService } from "@/lib/conciergeServices";
import type { GroceryFamily, GroceryList, SavedGroceryList } from "@/lib/groceryList";
import type { FollowupItem } from "@/lib/followup";
import type { CartFleetData } from "@/lib/golfCarts";

const DATASET = process.env.SANITY_CONCIERGE_DATASET || "concierge";
const API = "2024-01-01";

const token = () => process.env.SANITY_CONCIERGE_TOKEN || "";
export const conciergeReady = () => !!token();

export const isValidCode = (code: string) => /^[a-z0-9]{6,24}$/i.test(code);

// ─── Low-level Sanity calls ──────────────────────────────────────────────────

async function query<T>(groq: string, params: Record<string, unknown> = {}): Promise<T> {
  const url = new URL(`https://${SANITY_PROJECT_ID}.api.sanity.io/v${API}/data/query/${DATASET}`);
  url.searchParams.set("query", groq);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(`$${k}`, JSON.stringify(v));
  const res = await fetch(url.toString(), { headers: { Authorization: `Bearer ${token()}` }, cache: "no-store" });
  if (!res.ok) throw new Error(`Concierge read failed: ${res.status}`);
  return ((await res.json()) as { result: T }).result;
}

async function mutate(mutations: unknown[]) {
  const res = await fetch(`https://${SANITY_PROJECT_ID}.api.sanity.io/v${API}/data/mutate/${DATASET}?returnIds=false`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mutations }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Concierge save failed: ${res.status} ${await res.text()}`);
}

const parse = <T,>(json?: string | null): T | null => {
  try {
    return json ? (JSON.parse(json) as T) : null;
  } catch {
    return null;
  }
};

// ─── The guest's arrival guide ──────────────────────────────────────────────

const RESERVATION_FIELDS = `"id": _id, code, guestName, email, phone, villa,
  "propertyType": coalesce(propertyType, "villa"), checkIn, checkOut, adults, children,
  answersJson, submittedAt, draftJson, draftStep, draftUpdatedAt, language, notifiedAnswersJson, depositLinks, depositTermsAt, depositTermsName,
  "services": coalesce(services, []), setup, guideOpen, "groceryFamilies": coalesce(groceryFamilies, [])`;

type RawReservation = Omit<Reservation, "answers" | "draft"> & {
  answersJson?: string | null;
  notifiedAnswersJson?: string | null;
  draftJson?: string | null;
  draftStep?: number | null;
  draftUpdatedAt?: string | null;
  language?: string | null;
  services?: ConciergeService[];
};

function toReservation(raw: RawReservation): Reservation & { services: ConciergeService[] } {
  const { answersJson, notifiedAnswersJson, draftJson, draftStep, draftUpdatedAt, ...rest } = raw;
  const draftAnswers = normalizeAnswers(parse<ArrivalAnswers>(draftJson));
  return {
    ...rest,
    services: raw.services || [],
    answers: normalizeAnswers(parse<ArrivalAnswers>(answersJson)),
    notifiedAnswers: normalizeAnswers(parse<ArrivalAnswers>(notifiedAnswersJson)),
    draft: draftAnswers ? { answers: draftAnswers, step: draftStep ?? 0, updatedAt: draftUpdatedAt || "" } : null,
  };
}

export async function getReservation(code: string) {
  if (!conciergeReady() || !isValidCode(code)) return null;
  const raw = await query<RawReservation | null>(
    `*[_type == "reservation" && code == $code && !(_id in path("drafts.**"))][0]{ ${RESERVATION_FIELDS} }`,
    { code }
  );
  return raw ? toReservation(raw) : null;
}

/** The reservation whose other-family grocery link has this code, and that family. */
export async function getReservationByGroceryCode(code: string) {
  if (!conciergeReady() || !isValidCode(code)) return null;
  const raw = await query<RawReservation | null>(
    `*[_type == "reservation" && $code in groceryFamilies[].code && !(_id in path("drafts.**"))][0]{ ${RESERVATION_FIELDS} }`,
    { code }
  );
  if (!raw) return null;
  const r = toReservation(raw);
  const family = (r.groceryFamilies || []).find((f) => f.code === code);
  return family ? { reservation: r, family } : null;
}

/** The main guest added another family who will send their own grocery list. */
export async function addGroceryFamily(id: string, family: GroceryFamily) {
  await mutate([{ patch: { id, setIfMissing: { groceryFamilies: [] }, insert: { after: "groceryFamilies[-1]", items: [family] } } }]);
}

/** Removes a family (only while they haven't sent a list). */
export async function removeGroceryFamily(id: string, key: string) {
  await mutate([{ patch: { id, unset: [`groceryFamilies[_key=="${key}"]`] } }]);
}

/** The other family sent (or re-sent) their grocery list. */
export async function saveFamilyGroceryList(id: string, key: string, list: GroceryList) {
  const now = new Date().toISOString();
  const f = `groceryFamilies[_key=="${key}"]`;
  await mutate([
    { patch: { id, setIfMissing: { [`${f}.firstAt`]: now, [`${f}.times`]: 0 } } },
    { patch: { id, set: { [`${f}.listJson`]: JSON.stringify(list), [`${f}.sentAt`]: now }, inc: { [`${f}.times`]: 1 } } },
  ]);
}

/** Save the guest's answers on their reservation, and refresh the concierge's service list. */
export async function saveAnswers(id: string, answers: ArrivalAnswers, summary: string, services?: ConciergeService[], notified?: ArrivalAnswers | null) {
  await mutate([
    {
      patch: {
        id,
        set: {
          answersJson: JSON.stringify(answers),
          summary,
          submittedAt: new Date().toISOString(),
          status: "received",
          ...(services ? { services } : {}),
          ...(notified ? { notifiedAnswersJson: JSON.stringify(notified) } : {}),
        },
      },
    },
  ]);
}

/** Deposits: save the services (with their deposit status) and reservation-level fields (links, acceptance). */
export async function saveDeposits(id: string, services: ConciergeService[], extra: { depositLinks?: string; depositTermsAt?: string; depositTermsName?: string } = {}) {
  await mutate([{ patch: { id, set: { services, ...extra } } }]);
}

/** The concierge changed the guide on the guest's behalf (concierge mode): who and when. */
export async function markConciergeEdit(id: string, by: string) {
  await mutate([{ patch: { id, set: { conciergeEditAt: new Date().toISOString(), conciergeEditBy: by } } }]);
}

/** Opens some sections of a closed guide for the guest until a date, or closes it again (null). */
export async function setGuideOpen(id: string, open: GuideOpen | null) {
  await mutate([{ patch: open ? { id, set: { guideOpen: open } } : { id, unset: ["guideOpen"] } }]);
}

/** Someone of the team marked the guest's emails as resolved: who and when (kept as a history). */
export type FollowupResolved = { _key: string; at: string; by: string; email: string };

export async function markFollowupResolved(id: string, by: string, email: string) {
  const item: FollowupResolved = { _key: Math.random().toString(36).slice(2, 12), at: new Date().toISOString(), by, email };
  await mutate([{ patch: { id, setIfMissing: { followupResolved: [] }, insert: { after: "followupResolved[-1]", items: [item] } } }]);
  return item;
}

/** Saves a guest's list of pending emails (and, from the daily summary, up to when their emails were read). */
export async function saveFollowup(id: string, items: FollowupItem[], processedAt?: string) {
  await mutate([{ patch: { id, set: { followupItems: items, ...(processedAt ? { followupProcessedAt: processedAt } : {}) } } }]);
}

/** The concierge received these answers (daily summary of changes sent). */
export async function setNotified(id: string, answers: ArrivalAnswers) {
  await mutate([{ patch: { id, set: { notifiedAnswersJson: JSON.stringify(answers) } } }]);
}

/** The guest's progress while filling in the guide (so it follows them to another device, and for reminders). */
export async function saveDraft(id: string, answers: ArrivalAnswers, step: number, lang: "en" | "es") {
  await mutate([
    { patch: { id, set: { draftJson: JSON.stringify(answers), draftStep: step, draftUpdatedAt: new Date().toISOString(), draftLang: lang } } },
  ]);
}

// ─── Concierge panel ────────────────────────────────────────────────────────

export type Reminder = { _key: string; at: string; kind: string; by: string };

export type PanelReservation = Reservation & {
  services: ConciergeService[];
  generalNotes: string;
  addVat: boolean;
  reminders: Reminder[];
  summary: string;
  draftLang: "en" | "es" | "";
  createdAt: string;
  /** The grocery list the guest sent from the grocery page, or null. */
  grocery: SavedGroceryList | null;
  /** Hidden from the panel's lists (test, cancelled…); no automatic reminders. */
  archived: boolean;
  archivedAt: string;
  archivedBy: string;
  /** Last time the concierge changed the guide on the guest's behalf, and who. */
  conciergeEditAt?: string;
  conciergeEditBy?: string;
  /** "Marcar como resuelto" history (who resolved the guest's emails, and when); the latest is last. */
  followupResolved?: FollowupResolved[];
  /** Things the guest asked by email (see lib/followup.ts), and up to when their emails were read. */
  followupItems?: FollowupItem[];
  followupProcessedAt?: string;
};

const PANEL_FIELDS = `${RESERVATION_FIELDS}, summary, generalNotes, draftLang,
  "addVat": coalesce(addVat, true), "reminders": coalesce(reminders, []), "createdAt": _createdAt,
  "archived": coalesce(archived, false), archivedAt, archivedBy, conciergeEditAt, conciergeEditBy, "followupResolved": coalesce(followupResolved, []), "followupItems": coalesce(followupItems, []), followupProcessedAt,
  groceryJson, grocerySentAt, groceryFirstAt, "groceryTimes": coalesce(groceryTimes, 0)`;

type RawPanel = RawReservation & { summary?: string; generalNotes?: string; addVat?: boolean; reminders?: Reminder[]; draftLang?: string; createdAt: string; archived?: boolean; archivedAt?: string; archivedBy?: string; conciergeEditAt?: string; conciergeEditBy?: string; followupResolved?: FollowupResolved[]; followupItems?: FollowupItem[]; followupProcessedAt?: string;
  groceryJson?: string | null; grocerySentAt?: string | null; groceryFirstAt?: string | null; groceryTimes?: number };

function toPanel(raw: RawPanel): PanelReservation {
  return {
    ...toReservation(raw),
    summary: raw.summary || "",
    generalNotes: raw.generalNotes || "",
    addVat: raw.addVat !== false,
    reminders: raw.reminders || [],
    draftLang: raw.draftLang === "es" ? "es" : raw.draftLang === "en" ? "en" : "",
    createdAt: raw.createdAt,
    archived: raw.archived === true,
    archivedAt: raw.archivedAt || "",
    archivedBy: raw.archivedBy || "",
    conciergeEditAt: raw.conciergeEditAt || "",
    conciergeEditBy: raw.conciergeEditBy || "",
    followupResolved: raw.followupResolved || [],
    followupItems: raw.followupItems || [],
    followupProcessedAt: raw.followupProcessedAt || "",
    grocery: (() => {
      const list = parse<GroceryList>(raw.groceryJson);
      return list && raw.grocerySentAt
        ? { list, sentAt: raw.grocerySentAt, firstAt: raw.groceryFirstAt || raw.grocerySentAt, times: raw.groceryTimes || 1 }
        : null;
    })(),
  };
}

export async function listReservations(): Promise<PanelReservation[]> {
  const raw = await query<RawPanel[]>(
    `*[_type == "reservation" && !(_id in path("drafts.**"))] | order(checkIn asc){ ${PANEL_FIELDS} }`
  );
  return raw.map(toPanel);
}

export async function getReservationById(id: string): Promise<PanelReservation | null> {
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(id) || id.startsWith("drafts.")) return null;
  const raw = await query<RawPanel | null>(`*[_type == "reservation" && _id == $id][0]{ ${PANEL_FIELDS} }`, { id });
  return raw ? toPanel(raw) : null;
}

/** The concierge's work on a reservation: services (status, cost, notes), general notes, VAT. */
export async function saveConciergeData(id: string, data: { services: ConciergeService[]; generalNotes: string; addVat: boolean }) {
  await mutate([{ patch: { id, set: { services: data.services, generalNotes: data.generalNotes, addVat: data.addVat } } }]);
}

/** What the rental includes (golf cart, meals, cook or chef…), chosen by the concierge. The guide adapts to it.
 *  It's also remembered for the property, so the next booking of the same villa starts with it. */
export async function saveSetup(id: string, setup: StaySetup, villa: string, by: string) {
  const saved = { ...setup, configured: true };
  const key = villaKey(villa);
  await mutate([
    { patch: { id, set: { setup: saved } } },
    ...(key
      ? [{ createOrReplace: { _id: `villaSetup-${key}`, _type: "villaSetup", villa, setup: saved, updatedAt: new Date().toISOString(), updatedBy: by } }]
      : []),
  ]);
}

export type RememberedSetup = { setup: StaySetup; villa: string; updatedAt: string; updatedBy: string };

/** The setup last saved for this property (any booking), or null. */
export async function getVillaSetup(villa: string): Promise<RememberedSetup | null> {
  const key = villaKey(villa);
  if (!conciergeReady() || !key) return null;
  return query<RememberedSetup | null>(`*[_id == $id][0]{ setup, villa, updatedAt, updatedBy }`, { id: `villaSetup-${key}` });
}

/** Archive (hide from the panel) or bring back a reservation. Nothing is deleted. */
export async function setArchived(id: string, archived: boolean, by: string) {
  await mutate([{ patch: { id, set: archived ? { archived: true, archivedAt: new Date().toISOString(), archivedBy: by } : { archived: false } } }]);
}

/** Starts the guest's arrival guide over (e.g. after a test): erases the guide answers, the draft, the grocery list,
 *  the services and the reminder history. Keeps the link, what the rental includes (setup) and the general notes. */
export async function resetGuide(id: string, by: string) {
  await mutate([
    {
      patch: {
        id,
        unset: [
          "answersJson", "summary", "submittedAt", "notifiedAnswersJson",
          "draftJson", "draftStep", "draftUpdatedAt", "draftLang",
          "groceryJson", "grocerySentAt", "groceryFirstAt", "groceryTimes", "groceryFamilies",
          "reminders", "guideOpen",
        ],
      },
    },
    { patch: { id, set: { status: "sent", services: [], guideResetAt: new Date().toISOString(), guideResetBy: by } } },
  ]);
}

/** The guest sent (or re-sent) their grocery list. The latest one replaces the previous one. */
export async function saveGroceryList(id: string, list: GroceryList) {
  const now = new Date().toISOString();
  await mutate([
    { patch: { id, setIfMissing: { groceryFirstAt: now, groceryTimes: 0 } } },
    { patch: { id, set: { groceryJson: JSON.stringify(list), grocerySentAt: now }, inc: { groceryTimes: 1 } } },
  ]);
}

export async function addReminder(id: string, kind: string, by: string) {
  const item: Reminder = { _key: Math.random().toString(36).slice(2, 12), at: new Date().toISOString(), kind, by };
  await mutate([{ patch: { id, setIfMissing: { reminders: [] }, insert: { after: "reminders[-1]", items: [item] } } }]);
}

// ─── Cooks' recipe reviews ───────────────────────────────────────────────────
// Each time a cook sends her review on /cocina/recetas, her FULL recipes (every
// ingredient with her final amount) are saved as a "recipeReview" document, so
// Studio → Concierge → Recetas can download all cooks side by side.

export type ReviewedIngredient = {
  n: string; // ingredient name
  t: "base" | "opcion" | "basico";
  u: [string, string]; // unit singular / plural
  o: number; // original amount (per adult)
  q: number; // the cook's amount (0 when removed)
  x?: boolean; // removed
};
export type ReviewedDish = { id: string; name: string; ingredients: ReviewedIngredient[]; missing: string };
export type RecipeReviewPayload = { cook: string; menu: string; dishes: ReviewedDish[]; message: string };

export async function saveRecipeReview(p: RecipeReviewPayload) {
  const changed = p.dishes.filter(
    (d) => d.missing.trim() || d.ingredients.some((i) => i.x || Math.abs(i.q - i.o) > 1e-9)
  ).length;
  const res = await fetch(
    `https://${SANITY_PROJECT_ID}.api.sanity.io/v${API}/data/mutate/${DATASET}?returnIds=false`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        mutations: [
          {
            create: {
              _type: "recipeReview",
              cook: p.cook.trim().slice(0, 80) || "Sin nombre",
              menu: p.menu.slice(0, 40),
              submittedAt: new Date().toISOString(),
              dishCount: p.dishes.length,
              changedCount: changed,
              summary: p.message.slice(0, 20000),
              recipesJson: JSON.stringify(p.dishes),
            },
          },
        ],
      }),
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(`Recipe review save failed: ${res.status} ${await res.text()}`);
}

// ─── Email when a guest sends the arrival form ──────────────────────────────

export const arrivalLink = (r: Reservation, lang: "en" | "es") =>
  `https://www.beyondtravelingmx.com${lang === "es" ? "/es" : ""}/arrival/${r.code}`;
// The Concierge Master Sheet's Apps Script (deployed as a web app) emails the
// full details to concierge@ and a copy to the guest, and marks the booking.
// Set in Vercel: ARRIVAL_NOTIFY_URL (the web app URL) and ARRIVAL_NOTIFY_SECRET.

export async function notifyArrival(
  r: Reservation,
  m: { summary: string; guestSummary: string; conciergeHtml: string; guestHtml: string; conciergeSubject: string; guestSubject: string },
  lang: "en" | "es"
) {
  const url = process.env.ARRIVAL_NOTIFY_URL;
  const secret = process.env.ARRIVAL_NOTIFY_SECRET;
  if (!url || !secret) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        bookingId: r.id.startsWith("booking-") ? r.id.slice("booking-".length) : "",
        thread: true, // concierge copy as an internal note + guest copy, both in the guest's conversation
        guestName: r.guestName,
        email: r.email || "",
        villa: r.villa,
        checkIn: r.checkIn,
        checkOut: r.checkOut,
        lang,
        summary: m.summary, // plain text, English (concierge)
        guestSummary: m.guestSummary, // plain text, guest's language
        conciergeHtml: m.conciergeHtml, // designed email for the concierge
        guestHtml: m.guestHtml, // designed email for the guest
        conciergeSubject: m.conciergeSubject,
        guestSubject: m.guestSubject,
        link: arrivalLink(r, lang),
      }),
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) console.error("Arrival email failed:", res.status);
  } catch (err) {
    console.error("Arrival email failed:", err);
  } finally {
    clearTimeout(timer);
  }
}

/** Send a ready-made email (e.g. a reminder) through the Concierge Master Sheet's web app. */
/**
 * Sends an email from concierge@ through the Concierge Master Sheet's web app.
 * thread "guest": to the guest, inside their conversation (the thread of their Welcome email).
 * thread "internal": a notice for the concierge, inside that guest's conversation, only to concierge@
 * (guestEmail helps find it). thread "summary": a daily summary to concierge@, always in the same conversation.
 * Without thread: an email in its own thread (carts, other people).
 */
export async function sendViaSheet(m: {
  email: string; subject: string; html: string; text: string; bookingId?: string;
  thread?: "guest" | "internal" | "summary"; guestEmail?: string; replyTo?: string;
  /** thread "summary": a daily summary that always goes in the same conversation (bookingId names it), started with this subject. */
  threadSubject?: string;
}) {
  const url = process.env.ARRIVAL_NOTIFY_URL;
  const secret = process.env.ARRIVAL_NOTIFY_SECRET;
  if (!url || !secret) throw new Error("Email is not set up (ARRIVAL_NOTIFY_URL / ARRIVAL_NOTIFY_SECRET).");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, action: "reminder", ...m }),
      signal: ctrl.signal,
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || json.ok === false) throw new Error(`Email failed: ${json.error || res.status}`);
  } finally {
    clearTimeout(timer);
  }
}

// ─── Our golf carts (Carritos tab) ───────────────────────────────────────────

const CART_FLEET_ID = "cartFleet";

/** Which of our carts each requested cart goes to, and the dates a cart is out of service. */
export async function getCartFleet(): Promise<CartFleetData> {
  const doc = await query<Partial<CartFleetData> | null>(`*[_id == $id][0]{ assignments, blocks }`, { id: CART_FLEET_ID });
  return { assignments: doc?.assignments || [], blocks: doc?.blocks || [] };
}

export async function saveCartFleet(data: CartFleetData) {
  await mutate([{ createOrReplace: { _id: CART_FLEET_ID, _type: "cartFleet", ...data, updatedAt: new Date().toISOString() } }]);
}
