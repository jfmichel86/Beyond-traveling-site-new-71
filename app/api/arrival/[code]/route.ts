import { needsSetup } from "@/lib/arrival";
// Saves a guest's arrival form on their reservation (private concierge dataset).
// POST /api/arrival/<code>  { answers }
import { NextResponse } from "next/server";
import { getReservation, isValidCode, saveAnswers, conciergeReady, notifyArrival, arrivalLink, sendViaSheet } from "@/lib/concierge";
import { summarize, itinerary, guideClosed, onlySections, openFor, LOCKED_STATUSES, type ArrivalAnswers } from "@/lib/arrival";
import type { ConciergeService } from "@/lib/conciergeServices";

/**
 * Services the concierge already requested or confirmed can't be changed from the guide:
 * whatever the guest sent, they stay exactly as they were (the guide shows them locked).
 * With Meals opened by the concierge (dishesOpen), a locked lunch or dinner keeps its day and time but its dishes can change.
 */
function keepLocked(prev: ArrivalAnswers | null | undefined, next: ArrivalAnswers, services: ConciergeService[], dishesOpen = false): ArrivalAnswers {
  if (!prev) return next;
  const locked = services.filter((s) => s.source !== "manual" && !s.guestRemoved && LOCKED_STATUSES.includes(s.status)).map((s) => s.key);
  if (!locked.length) return next;
  const isLocked = (key: string) => locked.some((k) => k === key || k.startsWith(`${key}-`));
  const keep = <T extends { id: string }>(oldList: T[] = [], newList: T[] = [], prefix: string): T[] => {
    const out = newList.map((x) => (isLocked(`${prefix}${x.id}`) ? oldList.find((o) => o.id === x.id) || x : x));
    for (const o of oldList) if (isLocked(`${prefix}${o.id}`) && !out.some((x) => x.id === o.id)) out.push(o);
    return out;
  };
  const lockedMeal = <T extends { on: boolean; out?: boolean; time: string; dishes: unknown[]; note?: string; few?: unknown }>(old: T, now: T): T =>
    dishesOpen && old.on && now?.dishes?.length ? { ...old, dishes: now.dishes, note: now.note, few: now.few } : old;
  const meals = (next.meals || []).map((m) => {
    const old = (prev.meals || []).find((x) => x.date === m.date);
    if (!old) return m;
    return {
      ...m,
      lunch: isLocked(`lunch-${m.date}`) ? lockedMeal(old.lunch, m.lunch) : m.lunch,
      dinner: isLocked(`dinner-${m.date}`) ? lockedMeal(old.dinner, m.dinner) : m.dinner,
    };
  });
  return {
    ...next,
    arrivals: keep(prev.arrivals, next.arrivals, "arr-"),
    departures: keep(prev.departures, next.departures, "dep-"),
    carts: keep(prev.carts, next.carts, "cart-"),
    celebrations: keep(prev.celebrations, next.celebrations, "cel-"),
    activities: keep(prev.activities, next.activities, "act-"),
    meals,
    // A locked extra lunch/dinner keeps "extra meals" on
    extraMeals: locked.some((k) => /^(lunch|dinner)-/.test(k)) && prev.extraMeals === "yes" ? "yes" : next.extraMeals,
  };
}
import { renderArrivalEmail, arrivalSubject } from "@/lib/arrivalEmail";
import { mergeServices, servicesFromAnswers } from "@/lib/conciergeServices";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const code = params.code;
  if (code !== "demo" && !isValidCode(code)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });

  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ ok: false, error: "too-large" }, { status: 413 });

  let answers: ArrivalAnswers;
  let lang: "en" | "es" = "en";
  let seenSections: string[] | null = null; // what the guest's page let them edit when they opened it
  let seenLocked: string[] | null = null;
  try {
    const body = JSON.parse(raw) as { answers: ArrivalAnswers; lang?: string; sections?: unknown; locked?: unknown };
    answers = body.answers;
    if (Array.isArray(body.sections)) seenSections = body.sections.map(String).slice(0, 10);
    if (Array.isArray(body.locked)) seenLocked = body.locked.map(String).slice(0, 300);
    if (body.lang === "es") lang = "es";
    if (!answers || typeof answers !== "object" || !answers.main || !Array.isArray(answers.people)) throw new Error();
  } catch {
    return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
  }

  // The demo link never saves anything
  if (code === "demo") return NextResponse.json({ ok: true, demo: true });

  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });

  try {
    const reservation = await getReservation(code);
    if (!reservation) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    if (needsSetup(reservation)) return NextResponse.json({ ok: false, error: "not-ready" }, { status: 409 });
    // Closed 5 days before arrival: changes go through the concierge, who can open some sections again for the guest
    const open = openFor(reservation);
    if (guideClosed(reservation) && !open) return NextResponse.json({ ok: false, error: "closed" }, { status: 409 });
    const sections = Array.isArray(open) && reservation.answers ? open : null;
    // The concierge closed one of the sections while the guest was editing: nothing is saved and the guest is told
    if (sections && (!seenSections || seenSections.some((x) => !(sections as string[]).includes(x)))) return NextResponse.json({ ok: false, error: "sections" }, { status: 409 });
    if (sections) answers = onlySections(reservation.answers!, answers, sections); // anything else stays as it was
    const sent = answers;
    answers = keepLocked(reservation.answers, answers, reservation.services || [], !!sections?.includes("meals"));
    // A service requested or confirmed while the guest was editing it stays as it was: the guest is told
    const newlyLocked = (reservation.services || []).filter((s) => s.source !== "manual" && !s.guestRemoved && LOCKED_STATUSES.includes(s.status) && seenLocked && !seenLocked.includes(s.key)).map((s) => s.key);
    const itemOf = (x: ArrivalAnswers, key: string) => {
      const [, kind, id] = /^([a-z]+)-(.+)$/.exec(key) || [];
      const list = { arr: x.arrivals, dep: x.departures, cart: x.carts, cel: x.celebrations, act: x.activities }[kind || ""] as { id: string }[] | undefined;
      const day = (x.meals || []).find((m) => m.date === id);
      return JSON.stringify(kind === "lunch" ? day?.lunch : kind === "dinner" ? day?.dinner : (list || []).find((y) => id === y.id || id?.startsWith(`${y.id}-`)) ?? null);
    };
    const kept = newlyLocked.some((k) => itemOf(sent, k) !== itemOf(answers, k));
    const summary = summarize(reservation, answers);
    // Sent before? Then this is a change. The concierge gets the day's changes in one summary
    // (cron change-digest, 6 pm), so a guest who changes things several times in a day sends one email.
    const resent = !!(reservation.submittedAt && reservation.answers);
    // One row per requested service for the concierge panel (keeps work already done; marks what the guest changed)
    const services = mergeServices(reservation.services || [], servicesFromAnswers(reservation, answers), { markChanges: resent });
    // What the concierge has seen: first send = these answers; a change keeps the earlier base
    // (older guides without one start from the answers they had before this change)
    const notified = !resent ? answers : reservation.notifiedAnswers ? null : reservation.answers;
    await saveAnswers(reservation.id, answers, summary, services, notified);
    // Email the concierge and the guest (never blocks the guest's confirmation)
    const guestSummary = lang === "es" ? summarize(reservation, answers, "es") : summary;
    const bookingId = reservation.id.startsWith("booking-") ? reservation.id.slice("booking-".length) : "";
    const conciergeHtml = renderArrivalEmail(itinerary(reservation, answers, "en"), {
      audience: "concierge", link: arrivalLink(reservation, "en"), guestName: reservation.guestName, bookingId,
    });
    const guestHtml = renderArrivalEmail(itinerary(reservation, answers, lang), {
      audience: "guest", link: arrivalLink(reservation, lang), guestName: answers.main.name || reservation.guestName,
    });
    const name = answers.main.name.trim() || reservation.guestName;
    const conciergeSubject = arrivalSubject("en", name, reservation.villa, reservation.checkIn, reservation.checkOut);
    const guestSubject = arrivalSubject(lang, name, reservation.villa, reservation.checkIn, reservation.checkOut);
    if (!resent) {
      await notifyArrival(reservation, { summary, guestSummary, conciergeHtml, guestHtml, conciergeSubject, guestSubject }, lang).catch(() => undefined);
    } else {
      // A change: only the guest's copy now; the concierge gets it in today's summary
      const email = answers.main.email?.trim() || reservation.email || "";
      if (/@/.test(email))
        await sendViaSheet({ email, subject: guestSubject, html: guestHtml, text: guestSummary, bookingId, thread: "guest", guestEmail: reservation.email || email }).catch((err) => console.error(err));
    }
    return NextResponse.json({ ok: true, ...(kept ? { kept: true } : {}) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
