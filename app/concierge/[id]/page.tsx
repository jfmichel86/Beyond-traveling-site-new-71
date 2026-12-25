import React from "react";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/conciergeAuth";
import { fmtDate, isPartnerBooking, needsSetup, setupOf, STANDARD_SETUP, GROCERY_LATE_FEE, groupCounts, carArrivalWindow, villaArrivalWindow, vehicleName, pendingItems, guideClosed, guideCloseDate, mxToday, openFor } from "@/lib/arrival";
import type { PanelReservation } from "@/lib/concierge";
import PanelTop from "../PanelTop";
import ReservationPanel from "./ReservationPanel";
import { guideState, isDemo, loadAll, loadOne, loadVillaSetup, nights, peopleText, servicesOf } from "../data";
import { groupOf } from "@/lib/followup";
import { daysToArrival, groceryDeadline, isGroceryReminder, isFamilyGroceryReminder } from "@/lib/arrivalReminders";
import { GROCERY_DEADLINE_DAYS, familyList, familyGroceryLink } from "@/lib/groceryList";

export const dynamic = "force-dynamic";

/** How the guest is getting there, in one line. */
function arrivalLine(r: PanelReservation): string {
  const a = r.answers || r.draft?.answers;
  if (!a || !a.transport) return "";
  if (a.transport === "yes") {
    const f = a.arrivals[0];
    return f
      ? `Traslado reservado · ${vehicleName(f.vehicle)} · llega ${fmtDate(f.date, true)} ${f.private ? `en vuelo privado ${f.time ? `~${f.time}` : "(hora por confirmar)"}` : f.time}`
      : "Traslado reservado";
  }
  if (a.ownMode === "car") {
    const w = carArrivalWindow(a.ownArrival.time);
    return `Llega en auto · ${fmtDate(a.ownArrival.date, true)} ~${a.ownArrival.time}${w ? ` (esperar ${w.from}–${w.to})` : ""}`;
  }
  const w = villaArrivalWindow(a.ownArrival.time);
  if (a.ownArrival.private)
    return `Llega en vuelo privado por su cuenta · ${fmtDate(a.ownArrival.date, true)} ${a.ownArrival.time ? `~${a.ownArrival.time}` : "(hora por confirmar)"}${w ? ` · a la villa ~${w.eta}` : ""}`;
  return `Llega en avión por su cuenta · aterriza ${a.ownArrival.time}${w ? ` · a la villa ~${w.eta}` : ""}`;
}

export default async function ReservationPage({ params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) redirect("/concierge/login");
  const r = await loadOne(decodeURIComponent(params.id));
  if (!r) notFound();

  // Mexican Reserve booking not set up yet: start from what was saved last time for this property
  const remembered = isPartnerBooking(r.id) && !r.setup?.configured ? await loadVillaSetup(r.villa) : null;

  // The guest's pending emails: one list per stay group (same guest and dates), kept on its first rental
  const group = groupOf(await loadAll().catch(() => [r]), r.id);
  const owner = group[0] || r;
  const followup = {
    ownerId: owner.id,
    items: owner.followupItems || [],
    shared: group.filter((x) => x.id !== r.id).map((x) => x.villa.split(" - ")[0]),
  };

  const a = r.answers;
  const counts = a ? groupCounts(a.people) : null;
  const people = counts
    ? `${counts.total} huéspedes (${counts.adults} adultos, ${counts.children + counts.under5} niños)`
    : peopleText(r);
  const g = guideState(r);
  const guideReminders = r.reminders.filter((x) => !isGroceryReminder(x.kind));
  const groceryReminders = r.reminders.filter((x) => isGroceryReminder(x.kind) && !isFamilyGroceryReminder(x.kind));
  const lastGr = groceryReminders[groceryReminders.length - 1];
  const email = a?.main.email || r.email || "";
  const lateFeeMxn = GROCERY_LATE_FEE[r.propertyType];
  const mx = (iso: string) => new Date(new Date(iso).getTime() - 6 * 3600_000).toISOString().slice(0, 10);
  const groceryLate = r.grocery ? mx(r.grocery.firstAt) > groceryDeadline(r) : daysToArrival(r) < GROCERY_DEADLINE_DAYS;

  return (
    <>
      <PanelTop email={session.email} back={{ href: "/concierge", label: "Todas las rentas" }} />
      <ReservationPanel
        demo={isDemo()}
        id={r.id}
        bookingId={r.id.startsWith("booking-") ? r.id.slice(8) : ""}
        guest={a?.main.name || r.guestName}
        villa={r.villa}
        checkIn={r.checkIn}
        checkOut={r.checkOut}
        dates={`${fmtDate(r.checkIn, true)} → ${fmtDate(r.checkOut, true, true)} · ${nights(r.checkIn, r.checkOut)} noches${people ? ` · ${people}` : ""}`}
        contact={[a?.main.phone || r.phone || "", a?.main.email || r.email || ""].filter(Boolean)}
        arrival={arrivalLine(r)}
        guide={g}
        reminders={guideReminders.map((x) => ({ at: fmtDate(x.at.slice(0, 10), true), by: x.by }))}
        canRemind={(!r.submittedAt || pendingItems(r, r.answers).length > 0) && !!(r.answers?.main?.email || r.email) && !r.archived && !needsSetup(r)}
        summary={r.summary}
        guideOpen={guideClosed(r) && r.checkOut >= mxToday() && !needsSetup(r) ? (() => {
          const es = r.draftLang === "es" || (!r.draftLang && r.language === "es");
          const open = openFor(r) ? r.guideOpen! : null;
          // Sent by the guest after it was opened (the concierge's own changes also move submittedAt)
          const sentAt = Date.parse(r.submittedAt || "");
          const byStaff = Math.abs(Date.parse(r.conciergeEditAt || "") - sentAt) < 60_000;
          return {
            open: open ? { sections: open.sections, until: open.until, at: open.at } : null,
            submitted: !!r.submittedAt,
            closedOn: guideCloseDate(r),
            today: mxToday(),
            checkIn: r.checkIn,
            checkOut: r.checkOut,
            guest: a?.main.name || r.guestName,
            phone: (a?.main.phone || r.phone || "").replace(/\D/g, ""),
            link: `https://www.beyondtravelingmx.com${es ? "/es" : ""}/arrival/${r.code}`,
            es,
            changedAt: open && sentAt > Date.parse(open.at) && !byStaff ? new Date(sentAt).toLocaleString("es-MX", { timeZone: "America/Bahia_Banderas", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).replace(/\./g, "").replace(/([ap])\s?m\b/i, "$1m").replace(/(^|\s)([a-záéíóú]{3})(?=[\s,]|$)/g, (_m, s: string, w: string) => s + w.charAt(0).toUpperCase() + w.slice(1)) : "",
          };
        })() : null}
        followup={followup}
        resolved={(() => { const l = (r.followupResolved || []).slice(-1)[0]; return l ? { at: l.at, by: l.by } : null; })()}
        guideEdit={{
          link: `/es/arrival/${r.code}?concierge=1`,
          last: r.conciergeEditAt ? `${fmtDate(r.conciergeEditAt.slice(0, 10), true)} · ${r.conciergeEditBy || ""}` : "",
        }}
        deposit={{
          links: r.depositLinks || "",
          accepted: r.depositTermsAt ? `${fmtDate(r.depositTermsAt.slice(0, 10), true)}${r.depositTermsName ? ` · firmó ${r.depositTermsName}` : ""}` : "",
          canEmail: !!(r.answers?.main?.email || r.email),
          guestLink: `https://www.beyondtravelingmx.com${r.draftLang === "es" || (!r.draftLang && r.language === "es") ? "/es" : ""}/arrival/${r.code}/deposito`,
        }}
        grocery={{
          received: r.grocery
            ? `Lista recibida · ${fmtDate(r.grocery.sentAt.slice(0, 10), true)}${r.grocery.times > 1 ? ` (actualizada ${r.grocery.times} veces)` : ""}`
            : "",
          items: r.grocery ? r.grocery.list.items.length : 0,
          deadline: fmtDate(groceryDeadline(r), true),
          overdue: !r.grocery && daysToArrival(r) < GROCERY_DEADLINE_DAYS,
          reminders: groceryReminders.length,
          lastReminder: lastGr ? `${fmtDate(lastGr.at.slice(0, 10), true)} (${lastGr.by})` : "",
          canRemind: !r.grocery && !!email && !r.archived && daysToArrival(r) >= 0,
          lateFee: groceryLate && lateFeeMxn ? `Llegó tarde: aplica tarifa de MXN ${lateFeeMxn.toLocaleString("en-US")}` : "",
          families: (r.groceryFamilies || []).map((f) => {
            const saved = familyList(f);
            const rem = r.reminders.filter((x) => isFamilyGroceryReminder(x.kind, f._key));
            const last = rem[rem.length - 1];
            return {
              key: f._key,
              name: f.name,
              contact: [f.phone, f.email].filter(Boolean).join(" · "),
              received: saved ? `Lista recibida · ${fmtDate(saved.sentAt.slice(0, 10), true)}${saved.times > 1 ? ` (actualizada ${saved.times} veces)` : ""}` : "",
              items: saved ? saved.list.items.length : 0,
              reminders: last ? `${rem.length} correo${rem.length > 1 ? "s" : ""} · último ${fmtDate(last.at.slice(0, 10), true)} (${last.by})` : "Sin correos",
              link: familyGroceryLink(f, r.villa, r.checkIn, "https://www.beyondtravelingmx.com"),
              canRemind: !saved && /@/.test(f.email) && !r.archived && daysToArrival(r) >= 0,
            };
          }),
        }}
        setup={{
          initial: r.setup?.configured
            ? setupOf(r)
            : remembered
              ? { ...STANDARD_SETUP, ...remembered.setup, configured: false }
              : isPartnerBooking(r.id)
              ? { ...STANDARD_SETUP, configured: false, carts4: 0, carts6: 0, breakfast: false, extraMeals: false, extraMealsMxn: null }
              : STANDARD_SETUP,
          partner: isPartnerBooking(r.id),
          saved: !!r.setup?.configured,
          submitted: !!r.submittedAt,
          remembered: remembered
            ? `Ya está llenada con lo que se guardó para ${remembered.villa} el ${fmtDate(remembered.updatedAt.slice(0, 10), true)}${remembered.updatedBy ? ` (${remembered.updatedBy})` : ""}. Revisa que siga igual y guarda.`
            : "",
        }}
        initial={{ services: servicesOf(r), generalNotes: r.generalNotes, addVat: r.addVat }}
        unsaved={!r.services.length && servicesOf(r).length > 0}
        canReset={!!r.submittedAt || !!r.draft || !!r.grocery || (r.groceryFamilies || []).length > 0 || r.services.length > 0}
        archived={r.archived ? `Archivada${r.archivedAt ? ` el ${fmtDate(r.archivedAt.slice(0, 10), true)}` : ""}${r.archivedBy ? ` por ${r.archivedBy}` : ""}.` : ""}
      />
    </>
  );
}
