// Daily (vercel.json → crons, 6 pm Punta Mita): one email to concierge@ with every change
// the guests made to their arrival guides since the last summary.
// Vercel calls it with "Authorization: Bearer <CRON_SECRET>".
import { NextResponse } from "next/server";
import { conciergeReady, listReservations, sendViaSheet, setNotified } from "@/lib/concierge";
import { fmtDate, itinerary, mxToday } from "@/lib/arrival";
import { guideChanges, renderChangeDigest, type DigestEntry } from "@/lib/arrivalEmail";
import { GROCERY_EMAIL } from "@/lib/groceries";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const cap = (x: string) =>
  x.replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom|lunes|martes|miércoles|jueves|viernes|sábado|domingo|ene|feb|abr|may|jun|jul|ago|sept?|oct|nov|dic|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?=[^a-záéíóúñ]|$)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });

  const list = await listReservations();
  const entries: DigestEntry[] = [];
  const done: { id: string; answers: NonNullable<(typeof list)[number]["answers"]> }[] = [];
  for (const r of list) {
    if (r.archived || !r.submittedAt || !r.answers) continue;
    if (!r.notifiedAnswers) {
      done.push({ id: r.id, answers: r.answers }); // older guide: start comparing from today
      continue;
    }
    const changes = guideChanges(itinerary(r, r.notifiedAnswers, "es"), itinerary(r, r.answers, "es"));
    if (!changes.length) continue;
    entries.push({
      guest: r.answers.main.name || r.guestName,
      villa: r.villa,
      dates: `${cap(fmtDate(r.checkIn, true))} → ${cap(fmtDate(r.checkOut, true))}`,
      bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "",
      panelLink: `https://www.beyondtravelingmx.com/concierge/${encodeURIComponent(r.id)}`,
      changes,
    });
    done.push({ id: r.id, answers: r.answers });
  }

  if (entries.length) {
    const day = cap(new Date(`${mxToday()}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, ""));
    const { subject, html, text } = renderChangeDigest(entries, day);
    try {
      // Every day in the same conversation, so the concierge keeps reviewing one thread
      await sendViaSheet({ email: GROCERY_EMAIL, subject, html, text, thread: "summary", bookingId: "RESUMEN-CAMBIOS", threadSubject: "Cambios en guías de llegada" });
    } catch (err) {
      console.error(err);
      return NextResponse.json({ ok: false, error: "send-failed" }, { status: 500 }); // nothing marked: tomorrow's summary includes them
    }
  }
  // What the concierge has now seen
  for (const d of done) await setNotified(d.id, d.answers).catch((err) => console.error(err));
  return NextResponse.json({ ok: true, guests: entries.length });
}
