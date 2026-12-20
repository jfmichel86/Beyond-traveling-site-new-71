import React from "react";
import { includedInRent as isIncluded } from "@/lib/conciergeServices";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/conciergeAuth";
import { fmtDate } from "@/lib/arrival";
import { CATEGORIES, categoryOf } from "@/lib/serviceCategories";
import { discoverCategories } from "@/lib/discoverPuntaMita";
import PanelTop from "../PanelTop";
import ServicesBoard, { type BoardItem } from "./ServicesBoard";
import { isDemo, loadAll, peopleText, servicesOf } from "../data";

export const dynamic = "force-dynamic";

/** Every requested service of every active rental, to filter by supplier (transfers, golf carts, massages…). */
export default async function ServicesPage() {
  const session = getSession();
  if (!session) redirect("/concierge/login");
  const all = (await loadAll()).filter((r) => !r.archived);
  // Spanish names of the guide's activities ("Surf Experiences" → "Experiencias de surf")
  const ACT_ES = new Map(discoverCategories.flatMap((c) => c.activities.map((v) => [v.title.en, v.title.es] as const)));
  const labelOf = (cat: string) => (cat.startsWith("act:") ? ACT_ES.get(cat.slice(4)) || cat.slice(4) : CATEGORIES.find((c) => c.key === cat)?.label || "Otros");

  // Only what the guest asked for on top of the rent, to book with suppliers: not the meals the
  // villa's cook prepares as part of the rent (breakfasts, included lunch/dinner, the chef's menu)
  // nor the late check-out request (no supplier, no charge). Dinner reservations stay: they're booked
  // with the restaurant even though the guest pays there.
  // No supplier to book: included in the rent, or the late check-out request
  const includedInRent = (s: { key: string; charge: boolean }) => isIncluded(s) || s.key === "late-checkout";

  const items: BoardItem[] = all.flatMap((r) => {
    const guest = r.answers?.main.name || r.guestName;
    const people = r.answers ? r.answers.people.filter((p) => p.name.trim()).length : 0;
    const actOf = new Map((r.answers?.activities || []).map((x) => [`act-${x.id}`, x.activity]));
    return servicesOf(r)
      .filter((s) => !s.guestRemoved && (s.name || "").trim() && !includedInRent(s))
      .map((s) => ({
        id: r.id,
        bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "",
        guest,
        villa: r.villa,
        people: people ? `${people} huéspedes` : peopleText(r),
        stay: `${fmtDate(r.checkIn, true)} → ${fmtDate(r.checkOut, true)}`,
        checkOut: r.checkOut,
        key: s.key,
        name: s.name,
        detail: s.detail,
        when: s.when,
        date: s.sortDate || r.checkIn,
        status: s.status,
        notes: s.notes,
        category: categoryOf(s, actOf.get(s.key)),
        categoryLabel: labelOf(categoryOf(s, actOf.get(s.key))),
      }));
  });

  return (
    <>
      <PanelTop email={session.email} active="servicios" />
      <ServicesBoard items={items} demo={isDemo()} />
    </>
  );
}
