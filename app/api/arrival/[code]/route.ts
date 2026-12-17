import { needsSetup } from "@/lib/arrival";
// Saves a guest's arrival form on their reservation (private concierge dataset).
// POST /api/arrival/<code>  { answers }
import { NextResponse } from "next/server";
import { getReservation, isValidCode, saveAnswers, conciergeReady, notifyArrival, arrivalLink } from "@/lib/concierge";
import { summarize, itinerary, type ArrivalAnswers } from "@/lib/arrival";
import { renderArrivalEmail, arrivalSubject, guideChanges } from "@/lib/arrivalEmail";
import { mergeServices, servicesFromAnswers } from "@/lib/conciergeServices";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const code = params.code;
  if (code !== "demo" && !isValidCode(code)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });

  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ ok: false, error: "too-large" }, { status: 413 });

  let answers: ArrivalAnswers;
  let lang: "en" | "es" = "en";
  try {
    const body = JSON.parse(raw) as { answers: ArrivalAnswers; lang?: string };
    answers = body.answers;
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
    const summary = summarize(reservation, answers);
    // Sent before? Then this is a change: compare with what the concierge already had
    const resent = !!(reservation.submittedAt && reservation.answers);
    const changes = resent ? guideChanges(itinerary(reservation, reservation.answers!, "en"), itinerary(reservation, answers, "en")) : null;
    // One row per requested service for the concierge panel (keeps work already done; marks what the guest changed)
    const services = mergeServices(reservation.services || [], servicesFromAnswers(reservation, answers), { markChanges: resent });
    await saveAnswers(reservation.id, answers, summary, services);
    // Email the concierge and the guest (never blocks the guest's confirmation)
    const guestSummary = lang === "es" ? summarize(reservation, answers, "es") : summary;
    const bookingId = reservation.id.startsWith("booking-") ? reservation.id.slice("booking-".length) : "";
    const conciergeHtml = renderArrivalEmail(itinerary(reservation, answers, "en"), {
      audience: "concierge", link: arrivalLink(reservation, "en"), guestName: reservation.guestName, bookingId, changes,
    });
    const guestHtml = renderArrivalEmail(itinerary(reservation, answers, lang), {
      audience: "guest", link: arrivalLink(reservation, lang), guestName: answers.main.name || reservation.guestName,
    });
    const name = answers.main.name.trim() || reservation.guestName;
    const conciergeSubject =
      (changes ? (changes.length ? "CHANGES · " : "Re-sent, no changes · ") : "") + arrivalSubject("en", name, reservation.villa, reservation.checkIn, reservation.checkOut);
    const guestSubject = arrivalSubject(lang, name, reservation.villa, reservation.checkIn, reservation.checkOut);
    await notifyArrival(reservation, { summary, guestSummary, conciergeHtml, guestHtml, conciergeSubject, guestSubject }, lang).catch(() => undefined);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
