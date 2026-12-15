import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/conciergeAuth";
import { getCartFleet } from "@/lib/concierge";
import { DEMO_CART_FLEET, DEMO_CART_UNITS } from "@/lib/conciergeDemo";
import type { CartFleetData, CartUnit } from "@/lib/golfCarts";
import PanelTop from "../PanelTop";
import CartsBoard, { type RentalOption } from "./CartsBoard";
import { cartUnitsOf, isDemo, loadAll } from "../data";

export const dynamic = "force-dynamic";

/** Our two golf carts: who asked for an extra cart, which cart goes where, availability and income. */
export default async function CartsPage() {
  const session = getSession();
  if (!session) redirect("/concierge/login");

  const all = (await loadAll()).filter((r) => !r.archived);
  const today = new Date().toISOString().slice(0, 10);
  // Rentals the concierge can add a cart request to (staying now or coming)
  const rentals: RentalOption[] = all
    .filter((r) => r.checkOut >= today)
    .map((r) => ({
      id: r.id,
      label: `${r.answers?.main.name || r.guestName} · ${r.villa} · ${r.checkIn.slice(8)}/${r.checkIn.slice(5, 7)} → ${r.checkOut.slice(8)}/${r.checkOut.slice(5, 7)}`,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
    }))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

  let units: CartUnit[] = DEMO_CART_UNITS;
  let fleet: CartFleetData = DEMO_CART_FLEET;
  if (!isDemo()) {
    units = cartUnitsOf(all);
    fleet = await getCartFleet();
  }

  return (
    <>
      <PanelTop email={session.email} active="carritos" />
      <CartsBoard units={units} fleet={fleet} rentals={rentals} demo={isDemo()} />
    </>
  );
}
