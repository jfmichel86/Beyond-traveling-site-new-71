// Concierge mode: the concierge changes a guest's arrival guide on their behalf (a call, a text, a guest who
// prefers to talk to a person). Only for someone signed in to the concierge panel.
// Works any day (also after the guide closes) and can change services already requested or confirmed.
// POST /api/arrival/<code>/concierge  { answers, notifyGuest }
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { arrivalLink, conciergeReady, getReservation, getReservationById, isValidCode, markConciergeEdit, saveAnswers, sendViaSheet } from "@/lib/concierge";
import { itinerary, needsSetup, summarize, type ArrivalAnswers } from "@/lib/arrival";
import { mergeServices, servicesFromAnswers } from "@/lib/conciergeServices";
import { arrivalSubject, renderArrivalEmail } from "@/lib/arrivalEmail";
import { reminderLang } from "@/lib/arrivalReminders";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  const code = params.code;
  if (code !== "demo" && !isValidCode(code)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });

  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ ok: false, error: "too-large" }, { status: 413 });
  let answers: ArrivalAnswers;
  let notifyGuest = false;
  try {
    const body = JSON.parse(raw) as { answers: ArrivalAnswers; notifyGuest?: boolean };
    answers = body.answers;
    notifyGuest = body.notifyGuest === true;
    if (!answers || typeof answers !== "object" || !answers.main || !Array.isArray(answers.people)) throw new Error();
  } catch {
    return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
  }

  if (code === "demo") return NextResponse.json({ ok: true, demo: true }); // preview: nothing is saved
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });

  try {
    const reservation = await getReservation(code);
    if (!reservation) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    if (needsSetup(reservation)) return NextResponse.json({ ok: false, error: "not-ready" }, { status: 409 });
    // The guest's own confirmation isn't needed: the concierge entered it
    answers = { ...answers, confirmName: answers.confirmName || reservation.answers?.confirmName || "", confirmed: true };
    const summary = summarize(reservation, answers);
    // Services keep the concierge's work (status, cost, notes); not marked as "the guest changed this"
    const services = mergeServices(reservation.services || [], servicesFromAnswers(reservation, answers), { markChanges: false });
    // The concierge made these changes, so they don't go in the 6 pm summary of guests' changes
    await saveAnswers(reservation.id, answers, summary, services, answers);
    await markConciergeEdit(reservation.id, session.email);

    if (notifyGuest) {
      const panel = await getReservationById(reservation.id);
      const lang = panel ? reminderLang(panel) : reservation.language === "es" ? "es" : "en";
      const email = answers.main.email?.trim() || reservation.email || "";
      if (/@/.test(email)) {
        const html = renderArrivalEmail(itinerary(reservation, answers, lang), {
          audience: "guest", link: arrivalLink(reservation, lang), guestName: answers.main.name || reservation.guestName,
        });
        const name = answers.main.name.trim() || reservation.guestName;
        await sendViaSheet({
          email,
          subject: arrivalSubject(lang, name, reservation.villa, reservation.checkIn, reservation.checkOut),
          html,
          text: lang === "es" ? summarize(reservation, answers, "es") : summary,
          bookingId: reservation.id.startsWith("booking-") ? reservation.id.slice(8) : "",
          thread: "guest",
          guestEmail: reservation.email || email,
        }).catch((err) => console.error(err));
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
