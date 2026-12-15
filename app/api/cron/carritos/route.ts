// Daily, in the evening (vercel.json → crons): golf-cart email to Andrés.
// - Sundays: the week ahead (Monday to Sunday).
// - Other days: tomorrow's deliveries and pick-ups, only if there are any.
// Vercel calls it with "Authorization: Bearer <CRON_SECRET>".
import { NextResponse } from "next/server";
import { conciergeReady, getCartFleet, listReservations, sendViaSheet } from "@/lib/concierge";
import { CART_EMAIL_TO, plusDays, renderCartEmail } from "@/lib/cartEmail";
import { cartUnitsOf } from "@/app/concierge/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Today in Punta Mita (America/Bahia_Banderas). */
const localToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bahia_Banderas" });

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });

  const today = localToday();
  const tomorrow = plusDays(today, 1);
  const sunday = new Date(`${today}T12:00:00Z`).getUTCDay() === 0;
  const units = cartUnitsOf(await listReservations());
  const data = await getCartFleet();
  const mail = sunday
    ? renderCartEmail({ units, data, from: tomorrow, to: plusDays(tomorrow, 6), title: "La semana que viene" })
    : renderCartEmail({ units, data, from: tomorrow, to: tomorrow, title: "Mañana" });
  // Sunday's weekly summary always goes out; the daily one only when there's something to do
  if (!sunday && !mail.count) return NextResponse.json({ ok: true, sent: false, reason: "nothing-tomorrow" });
  await sendViaSheet({ email: CART_EMAIL_TO, subject: mail.subject, html: mail.html, text: mail.text });
  return NextResponse.json({ ok: true, sent: true, moves: mail.count });
}
