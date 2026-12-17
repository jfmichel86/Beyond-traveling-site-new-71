// Server-side helpers for the concierge pages (real data, or sample data when Sanity isn't set up locally).
import { conciergeReady, getReservationById, getVillaSetup, listReservations, type PanelReservation, type RememberedSetup } from "@/lib/concierge";
import { DEMO_PANEL, DEMO_VILLA_SETUPS } from "@/lib/conciergeDemo";
import { mergeServices, servicesFromAnswers, serviceTotals } from "@/lib/conciergeServices";
import { fmtDate, needsSetup, villaKey, pendingItems, pendingDeadline } from "@/lib/arrival";
import { cartPrice, daysBetween, type CartUnit } from "@/lib/golfCarts";

export const isDemo = () => !conciergeReady();

/** A reservation's services: the saved ones (with the concierge's work) brought up to date with the guest's answers. */
export const servicesOf = (r: PanelReservation) =>
  r.answers ? mergeServices(r.services, servicesFromAnswers(r, r.answers)) : r.services;

export async function loadAll(): Promise<PanelReservation[]> {
  return isDemo() ? DEMO_PANEL : listReservations();
}

export async function loadOne(id: string): Promise<PanelReservation | null> {
  if (isDemo()) return DEMO_PANEL.find((r) => r.id === id) || null;
  return getReservationById(id);
}

/** The setup last saved for this property, to start the next booking of the same villa with it. */
export async function loadVillaSetup(villa: string): Promise<RememberedSetup | null> {
  if (isDemo()) return DEMO_VILLA_SETUPS[villaKey(villa)] || null;
  return getVillaSetup(villa).catch(() => null);
}

export const STEP_NAMES = ["Bienvenida", "Tu grupo", "Traslados", "Comidas", "Carritos de golf", "Celebraciones y actividades", "Revisión"];

export type GuideState = {
  state: "received" | "incomplete" | "not-started";
  label: string;
  note: string;
  /** Sent, but the menu and/or activities are still to be chosen by the guest. */
  pending?: boolean;
};

export function guideState(r: PanelReservation): GuideState {
  const n = r.reminders.filter((x) => !x.kind.startsWith("grocery-")).length;
  let rem = n ? `${n} recordatorio${n > 1 ? "s" : ""}` : "Sin recordatorios";
  if (r.submittedAt) {
    // Opened the guide again and changed something, but hasn't sent it yet
    const unsent =
      !!r.draft?.answers && !!r.draft.updatedAt && r.draft.updatedAt > r.submittedAt &&
      JSON.stringify({ ...r.draft.answers, confirmName: "", confirmed: false }) !== JSON.stringify({ ...r.answers, confirmName: "", confirmed: false });
    if (unsent) rem = `Está cambiando su guía (aún sin enviar) · ${rem}`;
    const pend = pendingItems(r, r.answers);
    if (pend.length) {
      const what = pend.length === 2 ? "menú y actividades pendientes" : pend[0] === "menu" ? "menú pendiente" : "actividades pendientes";
      return { state: "received", pending: true, label: `Recibida · ${what}`, note: `Las elige antes del ${fmtDate(pendingDeadline(r), true)} · ${rem}` };
    }
    const changed = (r.services || []).filter((x) => x.guestChangedAt).length;
    if (changed) return { state: "received", pending: true, label: `Cambios del huésped · ${fmtDate(r.submittedAt.slice(0, 10), true)}`, note: `${changed} ${changed === 1 ? "servicio cambió" : "servicios cambiaron"} · ${rem}` };
    return { state: "received", label: `Recibida · ${fmtDate(r.submittedAt.slice(0, 10), true)}`, note: rem };
  }
  if (r.draft) return { state: "incomplete", label: "Incompleta", note: `Se quedó en ${STEP_NAMES[r.draft.step] || "el paso " + (r.draft.step + 1)} · ${rem}` };
  return { state: "not-started", label: "Sin abrir", note: rem };
}

export const nights = (a: string, b: string) =>
  Math.max(0, Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000));

export const peopleText = (r: PanelReservation) => {
  const total = (r.adults || 0) + (r.children || 0);
  return total ? `${total} huéspedes` : "";
};

export function rowOf(r: PanelReservation) {
  const t = serviceTotals(servicesOf(r), r.addVat);
  return {
    id: r.id,
    bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "",
    guest: r.guestName,
    villa: r.villa,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    dates: `${fmtDate(r.checkIn, true)} → ${fmtDate(r.checkOut, true)}`,
    people: peopleText(r),
    guide: guideState(r),
    confirmed: t.confirmed,
    active: t.active,
    total: t.total,
    archived: r.archived,
    /** Mexican Reserve booking whose included services aren't chosen yet (guide closed). */
    needsSetup: needsSetup(r),
  };
}
export type Row = ReturnType<typeof rowOf>;

/** Every extra golf cart asked for in the active rentals (one per service), for the "Carritos" tab. */
export function cartUnitsOf(all: PanelReservation[]): CartUnit[] {
  return all
    .filter((r) => !r.archived)
    .flatMap((r) => {
      const carts = servicesOf(r).filter((s) => s.cart && !s.guestRemoved);
      return carts.map((s) => {
        const c = s.cart!;
        const m = s.key.match(/^(cart-.+)-(\d+)$/);
        const of = m ? carts.filter((x) => x.key.startsWith(`${m[1]}-`)).length : 1;
        return {
          unit: `${r.id}|${s.key}`,
          reservationId: r.id,
          bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "",
          serviceKey: s.key,
          guest: r.answers?.main.name || r.guestName,
          villa: r.villa,
          from: c.from,
          to: c.to,
          days: daysBetween(c.from, c.to),
          size: c.size,
          n: m ? Number(m[2]) : 1,
          of,
          amount: s.cost ?? cartPrice(c.size, c.from, c.to, r.checkIn),
          status: s.status,
          manual: s.source === "manual",
        };
      });
    });
}
