// Arrival and departure times for the maintenance team, worked out from each guest's arrival guide.
// The Concierge Master Sheet reads this every hour (Apps Script "HorasAutomaticas") and fills
// ARRIVAL TIME / DEPARTURE TIME, unless the concierge typed a time there herself.
// Key = ARRIVAL_INFO_KEY in Vercel (same as followup and arrival-info).
// GET /api/concierge/stay-times?key=…
//   → { ok, items: [{ id, code, bookingIds, checkIn, checkOut, arrival, arrivalDate, departure, departureDate }] }
//   arrival   = estimated arrival of the main guest at the villa (landing + 1 h 30, or the time they drive in)
//   departure = when the main guest leaves the villa (pickup time, or when they drive off)
//   "" = still unknown. Stays that ended more than 2 days ago are left out.
import { NextResponse } from "next/server";
import { conciergeReady, listReservations } from "@/lib/concierge";
import { checkInMoment, leaveVillaMoment, type HandTransfer } from "@/lib/checkInOut";
import { parseTime } from "@/lib/arrival";
import { isOff } from "@/lib/conciergeServices";
import { servicesOf } from "@/app/concierge/data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const mxToday = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const authorized = (req: Request) => {
  const key = process.env.ARRIVAL_INFO_KEY || "";
  return !!key && new URL(req.url).searchParams.get("key") === key;
};

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  try {
    const since = addDays(mxToday(), -2);
    const all = await listReservations();
    // Rows joined into one stay keep their own (archived) guide marked "unida a BK-…": they get the same times
    const joined = new Map<string, string[]>();
    for (const r of all) {
      const m = /^unida a (\S+)/.exec(r.archivedBy || "");
      if (r.archived && m) joined.set(`booking-${m[1]}`, [...(joined.get(`booking-${m[1]}`) || []), r.id.replace(/^booking-/, "")]);
    }
    const items = all
      .filter((r) => !r.archived && r.checkOut >= since && r.answers)
      .map((r) => {
        const a = r.answers;
        const services = servicesOf(r);
        // Without flights in the guide: transfers the concierge added by hand ("Traslado de llegada / salida" with a time)
        const byHand = (date: string, re: RegExp): HandTransfer[] => {
          if (a?.transport === "yes" || (a?.transport === "no" && a.ownMode)) return [];
          return services
            .filter((s) => !isOff(s.status) && !s.guestRemoved && s.sortDate === date && re.test(s.name) && /traslado|transfer/i.test(s.name))
            .flatMap((s) => {
              const t = s.setTime || /(\d{1,2}:\d{2}\s*[ap]\.?\s*m\.?)/i.exec(s.when || "")?.[1] || "";
              const mins = parseTime(t);
              return mins === null ? [] : [{ mins, party: `${s.detail} ${s.notes || ""}` }];
            });
        };
        const lateOk = services.some((s) => s.key === "late-checkout" && s.status === "confirmed");
        const cin = checkInMoment(r, a, byHand(r.checkIn, /llegada|arrival/i));
        const out = leaveVillaMoment(r, a, lateOk, byHand(r.checkOut, /salida|departure/i));
        return {
          id: r.id,
          code: r.code,
          bookingIds: [r.id.replace(/^booking-/, ""), ...(joined.get(r.id) || [])],
          checkIn: r.checkIn,
          checkOut: r.checkOut,
          arrival: cin.time,
          arrivalDate: cin.date,
          departure: out.time,
          departureDate: out.date,
        };
      });
    return NextResponse.json({ ok: true, items });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
