// Check-in and check-out lines that every itinerary shows by default, at the MAIN GUEST's times
// (not the first group to arrive or the last one to leave).
//  · Check-in: when the main guest is expected at the villa (landing + 1 h 30, or the time they said if they drive).
//  · Check-out: 1 hour before their transfer picks them up, or before they leave the villa — but on the last day never
//    after the property's check-out time (11:00 am), unless a late check-out is confirmed.
import { addDays, fmtTime, parseTime, rideOf, setupOf, VILLA_ARRIVAL_AFTER_LANDING, type ArrivalAnswers, type Reservation } from "@/lib/arrival";

/** time "" = still to be confirmed · party = the main guest's flight, only when there are several */
export type StayMoment = { date: string; time: string; party: string };
/** A transfer the concierge added by hand (used when the guide has no flights). */
export type HandTransfer = { mins: number; party: string };

const DAY = 1440;
const at = (date: string, mins: number, party = ""): StayMoment =>
  mins >= DAY ? { date: addDays(date, 1), time: fmtTime(mins - DAY), party } : mins < 0 ? { date: addDays(date, -1), time: fmtTime(mins + DAY), party } : { date, time: fmtTime(mins), party };

const words = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1);

/** The main guest's flight: the one marked in the guide; else the one with their last name; else the first one listed. */
export function mainGuestOf<T extends { id?: string; party: string }>(list: T[], mainName: string, chosen?: string): T | undefined {
  const marked = chosen ? list.find((f) => f.id === chosen) : undefined;
  if (marked || list.length < 2) return marked || list[0];
  const name = words(mainName);
  const has = (f: T, w: string[]) => words(f.party).some((x) => w.includes(x));
  return list.find((f) => has(f, name.slice(1))) || list.find((f) => has(f, name)) || list[0];
}
const mainName = (r: Reservation, a: ArrivalAnswers | null | undefined) => a?.main?.name?.trim() || r.guestName;

/** early = before the villa's check-in time. */
export function checkInMoment(r: Reservation, a: ArrivalAnswers | null | undefined, byHand: HandTransfer[] = []): StayMoment & { early: boolean } {
  const from = parseTime(setupOf(r).checkInTime) ?? 15 * 60;
  let date = r.checkIn, mins: number | null = null, party = "";
  if (a?.transport === "yes") {
    const f = mainGuestOf(a.arrivals, mainName(r, a), a.mainArrival);
    const t = f && parseTime(f.time) !== null ? parseTime(rideOf(a.arrivals, f, false).landing) : null; // a shared van waits for its last flight
    if (f && a.arrivals.length > 1) party = f.party;
    // A flight before the stay starts doesn't tell when they get to the villa
    if (f && (f.date || r.checkIn) >= r.checkIn) { date = f.date || r.checkIn; mins = t === null ? null : t + VILLA_ARRIVAL_AFTER_LANDING; }
  } else if (a?.transport === "no" && a.ownMode) {
    const t = parseTime(a.ownArrival.time);
    if ((a.ownArrival.date || r.checkIn) >= r.checkIn) { date = a.ownArrival.date || r.checkIn; mins = t === null ? null : a.ownMode === "car" ? t : t + VILLA_ARRIVAL_AFTER_LANDING; }
  } else {
    const f = mainGuestOf(byHand, mainName(r, a));
    if (f) mins = f.mins + VILLA_ARRIVAL_AFTER_LANDING;
  }
  return mins === null ? { date, time: "", party, early: false } : { ...at(date, mins, party), early: date === r.checkIn && mins < from };
}

/** lateOk = the late check-out is confirmed. */
export function checkOutMoment(r: Reservation, a: ArrivalAnswers | null | undefined, lateOk = false, byHand: HandTransfer[] = []): StayMoment {
  return leaving(r, a, lateOk, byHand, false);
}

/** When the main guest LEAVES the villa (their pickup, or when they drive off) — for maintenance.
 *  A flight on a later day, or no departure in the guide: the property's check-out time. */
export function leaveVillaMoment(r: Reservation, a: ArrivalAnswers | null | undefined, lateOk = false, byHand: HandTransfer[] = []): StayMoment {
  return leaving(r, a, lateOk, byHand, true);
}

function leaving(r: Reservation, a: ArrivalAnswers | null | undefined, lateOk: boolean, byHand: HandTransfer[], pickup: boolean): StayMoment {
  const official = parseTime(setupOf(r).checkOutTime) ?? 11 * 60;
  const limit = Math.max(official, (lateOk ? parseTime(a?.lateCheckout?.time || "") : null) ?? 0);
  // When the main guest leaves the villa, in minutes (null = unknown)
  const leaves = (f: { time: string; intl: boolean; private?: boolean }) => {
    const t = parseTime(f.time);
    if (t === null) return null;
    if (f.private) return t - 150 < limit ? null : t - 90; // the pickup is agreed with the concierge
    return t - (f.intl ? 180 : 120);
  };
  let date = r.checkOut, out: number | null = null, party = "";
  if (a?.transport === "yes" && a.departures.length) {
    const f = mainGuestOf(a.departures, mainName(r, a), a.mainDeparture)!;
    if (a.departures.length > 1) party = f.party;
    if (f.date && f.date > r.checkOut) return at(r.checkOut, limit, party); // flies another day: leaves the villa at check-out time
    date = f.date || r.checkOut;
    const ride = rideOf(a.departures, f, true);
    out = ride.members.length > 1 ? parseTime(ride.pickup) : leaves(f);
  } else if (a?.transport === "no" && a.ownMode) {
    const o = a.ownDeparture;
    if (o.date && o.date > r.checkOut) return at(r.checkOut, limit);
    date = o.date || r.checkOut;
    out = a.ownMode === "car" ? parseTime(o.time) : leaves(o);
  } else {
    const f = mainGuestOf(byHand, mainName(r, a));
    if (!f) return pickup ? { date: r.checkOut, time: "", party: "" } : at(r.checkOut, limit); // maintenance: still unknown
    out = f.mins;
  }
  if (out === null) return { date, time: "", party };
  if (pickup) return at(date, out, party);
  return at(date, date === r.checkOut ? Math.min(out - 60, limit) : out - 60, party);
}
