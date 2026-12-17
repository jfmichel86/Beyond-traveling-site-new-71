// The guest's "Confirm & pay the deposit" page: the services the concierge quoted, the deposit (50%),
// the cancellation policy to accept, and how to pay (card link or wire transfer).
import React from "react";
import { notFound } from "next/navigation";
import { conciergeReady, getReservation } from "@/lib/concierge";
import { DEMO_PANEL } from "@/lib/conciergeDemo";
import { needsDeposit } from "@/lib/conciergeServices";
import { depositOf, type ConciergeService } from "@/lib/conciergeServices";
import { addDays, freeCancelUntil, highDemandOf, isPartnerBooking } from "@/lib/arrival";
import { linksOf } from "@/lib/payments";
import DepositPage, { type DepositView } from "./DepositPage";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Deposit | Beyond Traveling" }, robots: { index: false, follow: false } };

export default async function Page({ params }: { params: { code: string } }) {
  // /arrival/demo/deposito: preview with sample services (nothing is saved)
  const demo = params.code === "demo";
  if (!demo && !conciergeReady()) notFound();
  const r = demo
    ? (() => {
        const d = DEMO_PANEL.find((x) => x.id === "booking-BK-0052")!;
        return { ...d, depositLinks: "https://pay.example.com/demo-deposit", services: d.services.map((s) => (needsDeposit(s) && (s.cost || 0) > 0 ? { ...s, depositStatus: "requested" as const } : s)) };
      })()
    : await getReservation(params.code).catch(() => null);
  if (!r) notFound();
  const list = (r.services || []).filter((s: ConciergeService) => s.depositStatus && !s.guestRemoved);
  const view: DepositView = {
    code: demo ? "demo" : r.code,
    villa: r.villa,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    guest: r.answers?.main?.name || r.guestName,
    partner: isPartnerBooking(r.id),
    highDemand: highDemandOf(r.checkIn)?.en || highDemandOf(addDays(r.checkOut, -1))?.en || "",
    highDemandEs: highDemandOf(r.checkIn)?.es || highDemandOf(addDays(r.checkOut, -1))?.es || "",
    links: linksOf(r.depositLinks),
    acceptedAt: r.depositTermsAt || "",
    items: list.map((s) => ({
      key: s._key,
      name: s.name,
      nameEn: s.nameEn || s.name,
      when: s.when,
      whenEn: s.whenEn || s.when,
      detail: s.detail,
      detailEn: s.detailEn || s.detail,
      price: s.cost || 0,
      deposit: depositOf(s),
      status: s.depositStatus as "requested" | "accepted" | "paid",
      cancelUntil: freeCancelUntil(s.sortDate || r.checkIn).date,
    })),
  };
  return <DepositPage view={view} />;
}
