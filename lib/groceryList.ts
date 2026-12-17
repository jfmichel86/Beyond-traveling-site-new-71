// ─────────────────────────────────────────────────────────────
// A guest's grocery list, saved on their reservation when they send it from
// /groceries?code=… (the link in their arrival guide or in a reminder).
// Shared by the grocery page, the API and the concierge panel; no server-only
// imports here.
// ─────────────────────────────────────────────────────────────

/** The concierge needs the list at least this many days before arrival. */
export const GROCERY_DEADLINE_DAYS = 5;

export type GroceryLine = {
  id: string;
  cat: string; // category, English
  catEs: string; // category, Spanish
  name: string;
  nameEs: string;
  qty: number;
  unit: string; // unit label, English (already singular/plural)
  unitEs: string; // unit label, Spanish
  note: string;
};

export type GroceryList = {
  items: GroceryLine[];
  party: string; // "2 adultos, 1 niño"
  allergies: string;
  requests: string;
  lang: "en" | "es";
};

export type SavedGroceryList = {
  list: GroceryList;
  sentAt: string; // last time the guest sent it (ISO)
  firstAt: string; // first time (ISO)
  times: number; // how many times it was sent
};

const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Plain text in Spanish, for the concierge and the shopper (English name in brackets). */
export function groceryTextEs(l: GroceryList): string {
  const out: string[] = [];
  let last = "";
  for (const i of l.items) {
    const cat = i.catEs || i.cat;
    if (cat !== last) {
      out.push("", cat.toUpperCase());
      last = cat;
    }
    const en = i.name && i.name !== i.nameEs ? ` (${i.name})` : "";
    out.push(`• ${fmtQty(i.qty)} ${i.unitEs || i.unit} – ${i.nameEs || i.name}${en}${i.note ? ` – ${i.note}` : ""}`);
  }
  if (l.requests) out.push("", "OTRAS SOLICITUDES", l.requests);
  return out.join("\n").trim();
}

/** Cleans what the browser sent (sizes, types). Returns null when it isn't a list. */
export function cleanGroceryList(raw: unknown): GroceryList | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  if (!Array.isArray(r.items)) return null;
  const items: GroceryLine[] = r.items.slice(0, 400).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    const qty = Number(o.qty);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 999) return [];
    const name = str(o.name, 120) || str(o.nameEs, 120);
    if (!name) return [];
    return [{
      id: str(o.id, 80), cat: str(o.cat, 80), catEs: str(o.catEs, 80), name, nameEs: str(o.nameEs, 120) || name,
      qty: Math.round(qty * 10) / 10, unit: str(o.unit, 30), unitEs: str(o.unitEs, 30), note: str(o.note, 200),
    }];
  });
  const list: GroceryList = {
    items,
    party: str(r.party, 120),
    allergies: str(r.allergies, 500),
    requests: str(r.requests, 3000),
    lang: r.lang === "es" ? "es" : "en",
  };
  return list.items.length || list.requests ? list : null;
}

// ─── Other families in the group ─────────────────────────────────────────────
// When two or more families share the villa, the main guest can hand off a grocery
// list to someone in the other family from their arrival guide. That person gets
// their own link (a code that only opens the grocery page, never the guide), and
// their list is saved apart, under their name. Everything goes on the main guest's bill.

/** At most this many other families per booking. */
export const MAX_GROCERY_FAMILIES = 4;

/** As saved on the reservation (Sanity: groceryFamilies[]). */
export type GroceryFamily = {
  _key: string;
  code: string; // their own grocery-page code
  name: string; // the person who sends the list
  email: string;
  phone: string;
  lang: "en" | "es";
  addedAt: string; // ISO
  listJson?: string | null;
  sentAt?: string | null;
  firstAt?: string | null;
  times?: number;
};

/** The family's list, when they sent one. */
export function familyList(f: GroceryFamily): SavedGroceryList | null {
  if (!f.listJson || !f.sentAt) return null;
  try {
    const list = JSON.parse(f.listJson) as GroceryList;
    return { list, sentAt: f.sentAt, firstAt: f.firstAt || f.sentAt, times: f.times || 1 };
  } catch {
    return null;
  }
}

/** The grocery page for this family (path only, or a full URL with `site`). */
export function familyGroceryLink(f: { code: string; name: string; lang: "en" | "es" }, villa: string, arrival: string, site = ""): string {
  const q = new URLSearchParams({ code: f.code, name: f.name, villa, arrival });
  return `${site}${f.lang === "es" ? "/es" : ""}/groceries?${q.toString()}`;
}

/** What the main guest's guide sees about each family (no list contents). */
export type GroceryFamilyView = { key: string; name: string; email: string; phone: string; lang: "en" | "es"; link: string; sent: boolean };

export function familyView(f: GroceryFamily, villa: string, arrival: string): GroceryFamilyView {
  return { key: f._key, name: f.name, email: f.email, phone: f.phone, lang: f.lang, link: familyGroceryLink(f, villa, arrival), sent: !!f.sentAt };
}
