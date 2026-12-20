// ─────────────────────────────────────────────────────────────
// Guest email follow-up: the list of things each guest asked by email ("Pendientes por correo").
// Gemini (daily summary script) adds what's new in the guest's emails and marks as resolved what the
// concierge answered by email; the concierge marks each item in the panel (Resuelto / En espera / Deshacer).
// Every change keeps who and when. Shared by the panel and the API; no server-only imports.
// ─────────────────────────────────────────────────────────────

export type FollowupStatus = "open" | "waiting" | "resolved";

export type FollowupItem = {
  _key: string;
  text: string; // "Wants to arrive at 1 pm instead of 7:30 pm" (Spanish, short)
  askedOn: string; // "Vie 18 Dic" — the day the guest asked
  until?: string; // "2026-12-27" — last day it matters (the service's date); after it, the daily summary leaves it out
  source: "email" | "manual";
  createdAt: string; // ISO
  status: FollowupStatus;
  by: string; // who set the current status ("Paloma", "Correo de concierge@", "Gemini"…)
  at: string; // ISO, when
  history: { _key: string; status: FollowupStatus; by: string; at: string }[];
};

/** True when the item was for a day that already passed (the summary leaves it out; the panel still shows it). */
export const datePassed = (x: FollowupItem, today: string) => !!x.until && x.until < today;

export const FOLLOWUP_LABEL: Record<FollowupStatus, string> = { open: "Por responder", waiting: "En espera", resolved: "Resuelto" };

const rk = () => Math.random().toString(36).slice(2, 12);

export function newItem(text: string, askedOn: string, source: "email" | "manual", by: string, until?: string): FollowupItem {
  const now = new Date().toISOString();
  const u = until && /^\d{4}-\d{2}-\d{2}$/.test(until) ? { until } : {};
  return { _key: rk(), text: text.trim().slice(0, 300), askedOn: askedOn.trim().slice(0, 40), ...u, source, createdAt: now, status: "open", by, at: now, history: [{ _key: rk(), status: "open", by, at: now }] };
}

/** Changes one item's status, keeping the previous one in its history (so "Deshacer" can go back). */
export function setStatus(items: FollowupItem[], key: string, status: FollowupStatus, by: string): FollowupItem[] {
  const now = new Date().toISOString();
  return items.map((x) => (x._key === key && x.status !== status ? { ...x, status, by, at: now, history: [...(x.history || []), { _key: rk(), status, by, at: now }] } : x));
}

/** "Deshacer": back to the status it had before the last change. */
export function undoStatus(items: FollowupItem[], key: string, by: string): FollowupItem[] {
  const x = items.find((y) => y._key === key);
  if (!x) return items;
  const h = x.history || [];
  const prev = h.length >= 2 ? h[h.length - 2].status : "open";
  return setStatus(items, key, prev, by);
}

// ─── A guest's rentals shown together ────────────────────────────────────────
// Same guest (same name AND same email — an agency's email can be on several guests' bookings) with overlapping dates — two villas for one family, or a stay that wasn't
// united — share ONE list of pending emails, kept on the first rental (earliest check-in, then id).

type Groupable = { id: string; guestName: string; email?: string | null; answers?: { main?: { email?: string } } | null; checkIn: string; checkOut: string; archived?: boolean };

const nameOf = (r: Groupable) => r.guestName.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");

const emailsOf = (r: Groupable) => [r.email, r.answers?.main?.email].map((e) => (e || "").trim().toLowerCase()).filter((e) => /@/.test(e));

export function stayGroups<T extends Groupable>(list: T[]): T[][] {
  const groups: T[][] = [];
  for (const r of list.filter((x) => !x.archived)) {
    const em = emailsOf(r);
    const hit = em.length
      ? groups.find((G) => G.some((x) => nameOf(x) === nameOf(r) && emailsOf(x).some((e) => em.includes(e)) && x.checkIn <= r.checkOut && r.checkIn <= x.checkOut))
      : undefined;
    if (hit) hit.push(r);
    else groups.push([r]);
  }
  for (const G of groups) G.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.id.localeCompare(b.id));
  return groups;
}

/** The group a rental belongs to (the first one keeps the shared list). */
export function groupOf<T extends Groupable>(list: T[], id: string): T[] {
  return stayGroups(list).find((G) => G.some((x) => x.id === id)) || [];
}
