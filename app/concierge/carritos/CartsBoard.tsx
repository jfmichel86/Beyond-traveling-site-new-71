"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { fmtDate, GOLF_CARTS, seasonFor as seasonOf } from "@/lib/arrival";
import { isOff, type ServiceStatus } from "@/lib/conciergeServices";
import StatusSelect from "../StatusSelect";
import {
  FLEET,
  TARGET_LABEL,
  addDay,
  nightsIn,
  overlaps,
  planCarts,
  type CartBlock,
  type CartFleetData,
  type CartTarget,
  type CartUnit,
  type FleetId,
  type PlannedUnit,
} from "@/lib/golfCarts";


const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const mxn = (n: number) => `MXN $${Math.round(n).toLocaleString("en-US")}`;
const d = (s: string) => fmtDate(s, true);
const monthTitle = (y: number, m: number) => {
  const s = new Date(y, m, 1, 12).toLocaleDateString("es-MX", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const dayTitle = (s: string) => {
  const t = new Date(`${s}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};



// ── Dropdown and date field in the panel's own style (instead of the browser's) ──
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return { open, setOpen, ref };
}

const FIELD = "flex min-h-[42px] w-full items-center justify-between gap-3 border border-bt-sand-dark bg-white px-3 text-left text-[14px] text-bt-navy hover:border-bt-navy";
const Chevron = ({ open }: { open: boolean }) => (
  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 ${open ? "rotate-180" : ""}`}><polyline points="6 9 12 15 18 9" /></svg>
);

function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-gold-text">{label}</span>
      {children}
    </div>
  );
}

function Dropdown<T extends string | number>({ value, options, onChange, placeholder, label }: { value: T | ""; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void; placeholder?: string; label: string }) {
  const { open, setOpen, ref } = usePopover();
  const current = options.find((o) => o.value === value);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} className={FIELD}>
        <span className={`truncate ${current ? "" : "text-bt-charcoal-light"}`}>{current?.label || placeholder || "Elegir"}</span>
        <Chevron open={open} />
      </button>
      {open && (
        <ul role="listbox" className="absolute left-0 z-30 mt-1 max-h-[320px] min-w-full overflow-auto border border-bt-sand-dark bg-white py-1 shadow-[0_10px_28px_rgba(30,58,95,0.14)]">
          {options.map((o) => (
            <li key={String(o.value)}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`flex w-full items-center gap-3 whitespace-nowrap px-3.5 py-2.5 text-left text-[13.5px] ${o.value === value ? "bg-bt-cream font-semibold text-bt-navy" : "text-bt-charcoal hover:bg-bt-cream/70"}`}
              >
                <span className="flex-1">
                  {o.label}
                  {o.hint && <span className="ml-2 text-[12px] font-normal text-bt-charcoal-light">{o.hint}</span>}
                </span>
                {o.value === value && <span className="text-bt-gold-text">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DateField({ value, onChange, label, min, alignRight = false }: { value: string; onChange: (v: string) => void; label: string; min?: string; alignRight?: boolean }) {
  const { open, setOpen, ref } = usePopover();
  const base = value || min || iso(new Date());
  const [view, setView] = useState<[number, number]>([Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1]);
  React.useEffect(() => {
    if (open) { const b = value || min || iso(new Date()); setView([Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const [vy, vm] = view;
  const lead = new Date(vy, vm, 1, 12).getDay();
  const days = new Date(vy, vm + 1, 0).getDate();
  const today = iso(new Date());
  const move = (n: number) => setView(([yy, mm]) => { const t = new Date(yy, mm + n, 1); return [t.getFullYear(), t.getMonth()]; });
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} className={`${FIELD} min-w-[140px]`}>
        <span className={value ? "" : "text-bt-charcoal-light"}>{value ? fmtDate(value, true) : "Elegir fecha"}</span>
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0"><rect x="3" y="5" width="18" height="16" rx="1" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
      </button>
      {open && (
        <div role="dialog" aria-label={label} className={`absolute ${alignRight ? "right-0" : "left-0"} z-30 mt-1 w-[280px] border border-bt-sand-dark bg-white p-3 shadow-[0_10px_28px_rgba(30,58,95,0.14)]`}>
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} aria-label="Mes anterior" className="min-h-[32px] min-w-[32px] text-bt-navy hover:bg-bt-cream">‹</button>
            <span className="font-serif text-[17px] text-bt-navy">{monthTitle(vy, vm)}</span>
            <button type="button" onClick={() => move(1)} aria-label="Mes siguiente" className="min-h-[32px] min-w-[32px] text-bt-navy hover:bg-bt-cream">›</button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {["D", "L", "M", "M", "J", "V", "S"].map((w, i) => <span key={i} className="py-1 text-[11px] font-semibold text-bt-charcoal-light">{w}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const dd = iso(new Date(vy, vm, i + 1, 12));
              const off = !!min && dd < min;
              const on = dd === value;
              return (
                <button
                  key={dd}
                  type="button"
                  disabled={off}
                  onClick={() => { onChange(dd); setOpen(false); }}
                  className={`h-[34px] text-[13px] ${on ? "bg-bt-navy font-semibold text-white" : off ? "text-bt-sand-dark" : dd === today ? "font-semibold text-bt-gold-text hover:bg-bt-cream" : "text-bt-charcoal hover:bg-bt-cream"}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export type RentalOption = { id: string; label: string; checkIn: string; checkOut: string };

export default function CartsBoard({ units: initialUnits, fleet: initialFleet, rentals, demo }: { units: CartUnit[]; fleet: CartFleetData; rentals: RentalOption[]; demo: boolean }) {
  const [units, setUnits] = useState(initialUnits);
  const [fleet, setFleet] = useState(initialFleet);
  const [error, setError] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [cartView, setCartView] = useState<FleetId>("c1");
  const now = new Date();
  const today = iso(now);
  const [ym, setYm] = useState<[number, number]>([now.getFullYear(), now.getMonth()]);
  const [y, m] = ym;

  const plan = useMemo(() => planCarts(units, fleet, today), [units, fleet, today]);
  const active = plan.filter((u) => !isOff(u.status));
  const upcoming = active.filter((u) => u.to >= today);

  // ── Saving ──
  const post = async (body: Record<string, unknown>) => {
    if (demo) return true;
    try {
      const res = await fetch("/api/concierge/carritos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.status === 401) { window.location.href = "/concierge/login"; return false; }
      if (res.status === 409) {
        const j = (await res.json().catch(() => ({}))) as { with?: string[] };
        window.alert(busyMessage(typeof body.cart === "string" && body.cart in TARGET_LABEL ? TARGET_LABEL[body.cart as CartTarget] : "El carrito", j.with || []));
        return false;
      }
      if (!res.ok) throw new Error();
      setError("");
      return true;
    } catch {
      setError("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      return false;
    }
  };
  /** Who already has this cart (saved, not just suggested) or a block on those dates. */
  const clashesFor = (u: PlannedUnit, cart: CartTarget) => {
    if (cart === "ext") return [];
    const out = plan
      .filter((o) => o.unit !== u.unit && !isOff(o.status) && o.assigned === cart && overlaps(u, o))
      .map((o) => `${o.guest} (${o.villa}, ${d(o.from)} → ${d(o.to)})`);
    for (const b of fleet.blocks) if (b.cart === cart && overlaps(u, { from: b.from, to: addDay(b.to) })) out.push(`bloqueo: ${b.reason || "sin motivo"} (${d(b.from)} → ${d(b.to)})`);
    return out;
  };
  /** A cart can never be double-booked: if it's taken, say by whom and stop. */
  const busyMessage = (cart: string, list: string[]) =>
    `${cart} ya está ocupado en esas fechas:\n\n• ${list.join("\n• ")}\n\nNo se puede asignar. Elige el otro carrito o el proveedor externo, o cambia primero la otra reservación.`;
  const okToUse = (u: PlannedUnit, cart: CartTarget) => {
    const c = clashesFor(u, cart);
    if (c.length) window.alert(busyMessage(TARGET_LABEL[cart], c));
    return !c.length;
  };
  const assign = async (u: PlannedUnit, cart: CartTarget | "") => {
    if (cart && !okToUse(u, cart)) return;
    const before = fleet;
    const assignments = fleet.assignments.filter((a) => a.unit !== u.unit);
    if (cart) assignments.push({ _key: Math.random().toString(36).slice(2, 10), unit: u.unit, cart, by: "", at: new Date().toISOString() });
    setFleet({ ...fleet, assignments });
    if (!(await post({ action: "assign", unit: u.unit, cart }))) setFleet(before);
  };
  const setStatus = async (u: PlannedUnit, next: ServiceStatus) => {
    // Confirming fixes the cart: a suggestion becomes an assignment (warning first if that cart is taken)
    if (next === "confirmed" && u.target !== "ext") {
      if (!okToUse(u, u.target)) return;
      if (u.suggested) {
        const before = fleet;
        const assignments = [...fleet.assignments.filter((a) => a.unit !== u.unit), { _key: Math.random().toString(36).slice(2, 10), unit: u.unit, cart: u.target, by: "", at: new Date().toISOString() }];
        setFleet({ ...fleet, assignments });
        if (!(await post({ action: "assign", unit: u.unit, cart: u.target }))) { setFleet(before); return; }
      }
    }
    setUnits((list) => list.map((x) => (x.unit === u.unit ? { ...x, status: next } : x)));
    if (demo) return;
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(u.reservationId)}/service`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: u.serviceKey, status: next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setError("No se pudo cambiar el estado. Revisa tu conexión.");
    }
  };
  const [blk, setBlk] = useState<{ cart: FleetId; from: string; to: string; reason: string }>({ cart: "c1", from: "", to: "", reason: "" });
  const addBlock = async () => {
    if (!blk.from || !blk.to || blk.to < blk.from) { setError("Elige las fechas del bloqueo (la final no puede ser antes de la inicial)."); return; }
    const taken = plan
      .filter((o) => !isOff(o.status) && o.assigned === blk.cart && overlaps({ from: blk.from, to: addDay(blk.to) }, o))
      .map((o) => `${o.guest} (${o.villa}, ${d(o.from)} → ${d(o.to)})`);
    if (taken.length) { window.alert(busyMessage(TARGET_LABEL[blk.cart], taken)); return; }
    const before = fleet;
    const b: CartBlock = { _key: Math.random().toString(36).slice(2, 10), ...blk };
    setFleet({ ...fleet, blocks: [...fleet.blocks, b] });
    if (await post({ action: "block", ...blk })) setBlk({ cart: "c1", from: "", to: "", reason: "" });
    else setFleet(before);
  };
  const removeBlock = async (b: CartBlock) => {
    if (!window.confirm(`¿Quitar el bloqueo de ${TARGET_LABEL[b.cart]} (${d(b.from)} → ${d(b.to)})?`)) return;
    const before = fleet;
    setFleet({ ...fleet, blocks: fleet.blocks.filter((x) => x._key !== b._key) });
    if (!(await post({ action: "unblock", key: b._key }))) setFleet(before);
  };

  // ── Summary email to Andrés (delivers and picks up the carts) ──
  const [mailState, setMailState] = useState("");
  const sendToAndres = async () => {
    const pending = upcoming.filter((u) => u.suggested && u.target !== "ext" && u.from <= iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6, 12))).length;
    const extra = pending ? `\n\nOjo: ${pending} ${pending === 1 ? "pedido de esta semana sigue" : "pedidos de esta semana siguen"} solo sugerido${pending === 1 ? "" : "s"} y no ${pending === 1 ? "va" : "van"} en el correo. Confírmalos primero si ya están decididos.` : "";
    if (!window.confirm(`¿Enviar a Andrés (andres@beyondtravelingmx.com) las entregas y recolecciones de ${FLEET.map((c) => c.name).join(" y ")} de los próximos 7 días?${extra}`)) return;
    if (demo) { setMailState("Vista de prueba: no se envió"); return; }
    setMailState("Enviando…");
    try {
      const res = await fetch("/api/concierge/carritos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "email" }) });
      if (res.status === 401) { window.location.href = "/concierge/login"; return; }
      setMailState(res.ok ? `Enviado ✓ ${new Date().toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })}` : "No se pudo enviar");
    } catch {
      setMailState("No se pudo enviar");
    }
  };

  // ── Cart request added by the concierge ──
  const [req, setReq] = useState({ rental: "", size: "6" as "4" | "6", qty: 1, from: "", to: "" });
  const [adding, setAdding] = useState(false);
  const pickRental = (id: string) => {
    const r = rentals.find((x) => x.id === id);
    setReq({ ...req, rental: id, from: r?.checkIn || "", to: r?.checkOut || "" });
  };
  const reqRental = rentals.find((x) => x.id === req.rental);
  const reqDays = req.from && req.to && req.to > req.from ? Math.round((new Date(`${req.to}T12:00:00`).getTime() - new Date(`${req.from}T12:00:00`).getTime()) / 86400000) : 0;
  const reqPrice = reqRental && reqDays ? GOLF_CARTS[seasonOf(reqRental.checkIn)][req.size] * reqDays : 0;
  const addRequest = async () => {
    if (!req.rental) { setError("Elige la renta."); return; }
    if (!reqDays) { setError("Revisa las fechas: la recolección tiene que ser después de la entrega."); return; }
    if (demo) {
      const r = reqRental!;
      const extra: CartUnit[] = Array.from({ length: req.qty }, (_, i) => ({
        unit: `${r.id}|manual-cart-demo${Date.now()}${i}`, reservationId: r.id, bookingId: r.id.replace(/^booking-/, ""), serviceKey: `manual-cart-demo${Date.now()}${i}`,
        guest: r.label.split(" · ")[0], villa: r.label.split(" · ")[1] || "", from: req.from, to: req.to, days: reqDays, size: req.size, n: 1, of: 1, amount: reqPrice, status: "pending", manual: true,
      }));
      setUnits((list) => [...list, ...extra]);
      setReq({ rental: "", size: "6", qty: 1, from: "", to: "" });
      return;
    }
    setAdding(true);
    const ok = await post({ action: "request", reservationId: req.rental, size: req.size, qty: req.qty, from: req.from, to: req.to });
    setAdding(false);
    if (ok) window.location.reload();
  };
  const removeRequest = async (u: PlannedUnit) => {
    if (!window.confirm(`¿Borrar este pedido de carrito de ${u.guest} (${d(u.from)} → ${d(u.to)})? También se quita de la renta.`)) return;
    if (demo) { setUnits((list) => list.filter((x) => x.unit !== u.unit)); return; }
    if (await post({ action: "removeRequest", reservationId: u.reservationId, key: u.serviceKey })) setUnits((list) => list.filter((x) => x.unit !== u.unit));
  };

  // ── Two months on screen (first month + the next) ──
  const own = (u: PlannedUnit) => u.target !== "ext";
  const months = [0, 1].map((k) => {
    const t = new Date(y, m + k, 1, 12);
    const yy = t.getFullYear(), mm = t.getMonth();
    const next = new Date(yy, mm + 1, 1, 12);
    return { y: yy, m: mm, from: iso(t), to: iso(next), days: new Date(yy, mm + 1, 0).getDate(), title: monthTitle(yy, mm) };
  });
  type Month = (typeof months)[number];
  const dayIso = (mo: Month, i: number) => iso(new Date(mo.y, mo.m, i, 12));
  const isBusy = (cart: FleetId, day: string) => active.some((u) => u.target === cart && overlaps(u, { from: day, to: addDay(day) }));
  const busyDays = (cart: FleetId, mo: Month) => {
    let n = 0;
    for (let i = 1; i <= mo.days; i++) if (isBusy(cart, dayIso(mo, i))) n++;
    return n;
  };
  const earnings = (cart: FleetId, mo: Month) => {
    let all = 0, sug = 0;
    for (const u of active) {
      if (u.target !== cart) continue;
      const v = (u.amount / u.days) * nightsIn(u, mo.from, mo.to);
      all += v;
      if (u.suggested) sug += v;
    }
    return { all, sug };
  };
  const unassigned = upcoming.filter((u) => u.suggested).length;
  const warnings = upcoming.filter((u) => u.warnings.length).length;
  const shiftMonth = (n: number) => setYm(([yy, mm]) => { const t = new Date(yy, mm + n, 1); return [t.getFullYear(), t.getMonth()]; });

  // A day has two halves: the cart is picked up in the morning of the last day and delivered in the afternoon of the first.
  const morningOf = (cart: FleetId, day: string) => active.find((u) => u.target === cart && u.from < day && day <= u.to);
  const afternoonOf = (cart: FleetId, day: string) => active.find((u) => u.target === cart && u.from <= day && day < u.to);
  const blockOf = (cart: FleetId, day: string) => fleet.blocks.find((b) => b.cart === cart && b.from <= day && day <= b.to);
  const halfClass = (u: PlannedUnit | undefined, b: CartBlock | undefined, cart: FleetId) =>
    b ? "bg-[repeating-linear-gradient(45deg,#DCCEB2_0_4px,#F3EEE4_4px_8px)]" : !u ? "" : u.suggested ? "bg-[#D7E1EE]" : cart === "c1" ? "bg-bt-navy" : "bg-[#2F5D8A]";

  // ── Deliveries and pick-ups (our carts, next 14 days) ──
  const horizon = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14, 12));
  const moves = useMemo(() => {
    const list: { date: string; kind: "Entregar" | "Recoger"; u: PlannedUnit }[] = [];
    for (const u of active) {
      if (!own(u)) continue;
      if (u.from >= today && u.from <= horizon) list.push({ date: u.from, kind: "Entregar", u });
      if (u.to >= today && u.to <= horizon) list.push({ date: u.to, kind: "Recoger", u });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "Recoger" ? -1 : 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, today, horizon]);
  const movesByDay = useMemo(() => {
    const mp = new Map<string, typeof moves>();
    for (const x of moves) { if (!mp.has(x.date)) mp.set(x.date, []); mp.get(x.date)!.push(x); }
    return [...mp.entries()];
  }, [moves]);

  // ── Request list ──
  const listed = plan.filter((u) => showPast || u.to >= today).sort((a, b) => a.from.localeCompare(b.from) || a.guest.localeCompare(b.guest) || a.n - b.n);

  const seg = (on: boolean, suggested: boolean) =>
    `min-h-[34px] whitespace-nowrap border px-2.5 text-[12.5px] ${on ? (suggested ? "border-dashed border-bt-navy bg-bt-cream font-semibold text-bt-navy" : "border-bt-navy bg-bt-navy font-semibold text-white") : "border-bt-sand-dark bg-white text-bt-navy hover:border-bt-navy"}`;

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-5 pb-16 pt-8 sm:px-6">
      {demo && <p className="border-l-2 border-bt-gold bg-white px-4 py-3 text-[14px]">Vista de prueba con datos de ejemplo: los cambios no se guardan.</p>}
      {error && <p role="alert" className="border-l-2 border-[#8A4B12] bg-white px-4 py-3 text-[14px] text-[#8A4B12]">{error}</p>}

      <div>
        <h1 className="m-0 font-serif text-[44px] font-medium leading-none text-bt-navy">Chisco Carts</h1>
        <p className="m-0 mt-2 max-w-[760px] text-[14px] text-bt-charcoal-light">
          Nuestros 2 carritos de 6 pasajeros ({FLEET.map((c) => c.name).join(" y ")}) para los huéspedes que piden un carrito adicional. Los pedidos de 6 pasajeros tienen prioridad; si un carrito queda libre, puede ir a un pedido de 4 y se cobra como de 4. Lo que no cabe va con el proveedor externo.
        </p>
      </div>

      {/* Counts */}
      <div className="grid grid-cols-2 gap-3 sm:max-w-[520px]">
        {[
          { k: "Pedidos sin asignar", v: unassigned, hint: "Tienen sugerencia, falta confirmar" },
          { k: "Pedidos con aviso", v: warnings, hint: "Revisa los ⚠ en la lista" },
        ].map((x) => (
          <div key={x.k} className={`flex flex-col gap-0.5 border bg-white px-4 py-3 ${x.v ? "border-[#E3B58C]" : "border-bt-sand"}`}>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-gold-text">{x.k}</span>
            <span className={`font-serif text-[26px] leading-tight ${x.v ? "text-[#8A4B12]" : "text-bt-navy"}`}>{x.v}</span>
            <span className="text-[12px] text-bt-charcoal-light">{x.hint}</span>
          </div>
        ))}
      </div>

      {/* Which cart to show */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Carrito">
        {FLEET.map((c) => {
          const on = cartView === c.id;
          const e = earnings(c.id, months[0]);
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCartView(c.id)}
              className={`flex min-h-[52px] min-w-[200px] flex-col items-start justify-center border px-4 text-left ${on ? "border-bt-navy bg-bt-navy text-white" : "border-bt-sand-dark bg-white text-bt-navy hover:border-bt-navy"}`}
            >
              <span className="font-serif text-[20px] leading-tight">{c.name}</span>
              <span className={`text-[12px] ${on ? "text-bt-mist" : "text-bt-charcoal-light"}`}>{busyDays(c.id, months[0])} días rentado en {months[0].title.split(" ")[0].toLowerCase()} · {mxn(e.all)}</span>
            </button>
          );
        })}
      </div>

      {/* The chosen cart: earnings + two months */}
      {FLEET.filter((c) => c.id === cartView).map((cart) => (
        <section key={cart.id} className="border border-bt-sand bg-white">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-bt-sand px-5 py-4">
            <div>
              <h2 className="m-0 font-serif text-[26px] leading-none text-bt-navy">{cart.name}</h2>
              <span className="text-[12.5px] text-bt-charcoal-light">6 pasajeros</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {months.map((mo) => {
                const e = earnings(cart.id, mo);
                const used = busyDays(cart.id, mo);
                return (
                  <div key={mo.from} className="min-w-[190px] border border-bt-sand bg-bt-cream/40 px-4 py-2.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-gold-text">Ingreso · {mo.title}</span>
                    <span className="block font-serif text-[22px] leading-tight text-bt-navy">{mxn(e.all)}</span>
                    <span className="block text-[12px] text-bt-charcoal-light">
                      {used} de {mo.days} días rentado{e.sug > 0 ? ` · ${mxn(e.sug)} aún sugerido` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          {/* Month navigation + legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => shiftMonth(-1)} aria-label="Mes anterior" className="min-h-[38px] min-w-[38px] border border-bt-sand-dark bg-white text-bt-navy">‹</button>
              <span className="min-w-[260px] text-center font-serif text-[20px] text-bt-navy">{months[0].title} – {months[1].title}</span>
              <button type="button" onClick={() => shiftMonth(1)} aria-label="Mes siguiente" className="min-h-[38px] min-w-[38px] border border-bt-sand-dark bg-white text-bt-navy">›</button>
              <button type="button" onClick={() => setYm([now.getFullYear(), now.getMonth()])} className="ml-1 min-h-[38px] border border-bt-sand-dark bg-white px-3 text-[12.5px] text-bt-navy">Hoy</button>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px] text-bt-charcoal-light">
              <span className="flex items-center gap-1.5"><span className={`inline-block h-3 w-5 ${cart.id === "c1" ? "bg-bt-navy" : "bg-[#2F5D8A]"}`} /> Asignado</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-5 bg-[#D7E1EE]" /> Sugerido</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-5 bg-[repeating-linear-gradient(45deg,#DCCEB2_0_4px,#F3EEE4_4px_8px)]" /> Bloqueado</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-5 border border-bt-sand-dark bg-white" /> Libre</span>
              <span>Medio día: sale en la mañana / entra en la tarde</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 px-5 py-4 lg:grid-cols-2">
            {months.map((mo) => {
              const lead = new Date(mo.y, mo.m, 1, 12).getDay(); // 0 = Sunday
              return (
                <div key={mo.from}>
                  <p className="m-0 mb-2 font-serif text-[18px] text-bt-navy">{mo.title}</p>
                  <div className="grid grid-cols-7 gap-px border border-bt-sand bg-bt-sand">
                    {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((w) => (
                      <span key={w} className="bg-bt-cream py-1 text-center text-[10.5px] font-semibold uppercase tracking-[0.08em] text-bt-charcoal-light">{w}</span>
                    ))}
                    {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} className="bg-[#FBF9F5]" />)}
                    {Array.from({ length: mo.days }, (_, i) => {
                      const day = dayIso(mo, i + 1);
                      const am = morningOf(cart.id, day);
                      const pm = afternoonOf(cart.id, day);
                      const bl = blockOf(cart.id, day);
                      const starts = pm && (pm.from === day || i === 0 || new Date(`${day}T12:00:00`).getDay() === 0);
                      const shown = pm || am;
                      const dark = (u?: PlannedUnit) => !!u && !u.suggested && !bl;
                      const warn = [am, pm].some((u) => u && u.warnings.length);
                      const title = bl
                        ? `Bloqueado: ${bl.reason || "sin motivo"}`
                        : [am && am !== pm ? `Mañana: recoger en ${am.villa} (${am.guest})` : "", pm ? `${pm.from === day ? "Tarde: entregar en" : "Con"} ${pm.villa} (${pm.guest})${pm.suggested ? " · sugerido" : ""}` : ""].filter(Boolean).join(" · ") || "Libre";
                      const Cell = shown ? "a" : "div";
                      return (
                        <Cell
                          key={day}
                          {...(shown ? { href: `#u-${shown.unit}` } : {})}
                          title={`${d(day)} · ${title}`}
                          className={`relative block h-[58px] overflow-hidden bg-white no-underline ${warn ? "outline outline-2 -outline-offset-2 outline-[#C9772E]" : ""}`}
                        >
                          <span className={`absolute inset-y-0 left-0 w-1/2 ${halfClass(am, bl, cart.id)}`} />
                          <span className={`absolute inset-y-0 right-0 w-1/2 ${halfClass(pm, bl, cart.id)}`} />
                          <span className={`absolute left-1 top-0.5 z-[1] rounded-sm px-1 text-[11.5px] font-semibold ${day === today ? "bg-bt-gold text-white" : dark(am) || (dark(pm) && !am) ? "bg-white/90 text-bt-navy" : "text-bt-navy"}`}>{i + 1}</span>
                          {starts && pm && (
                            <span className="absolute bottom-1 left-1 z-[1] max-w-[calc(100%-8px)] truncate rounded-sm bg-white/90 px-1 text-[10.5px] font-semibold leading-tight text-bt-navy">
                              {pm.guest.split(" ").slice(-1)[0]}{pm.size === "4" ? " · 4" : ""}
                            </span>
                          )}
                          {bl && i + 1 === Number(bl.from.slice(8)) && bl.from.slice(0, 7) === day.slice(0, 7) && (
                            <span className="absolute inset-x-1 bottom-1 z-[1] truncate text-[10.5px] font-semibold text-[#5A5E65]">{bl.reason || "Bloqueado"}</span>
                          )}
                        </Cell>
                      );
                    })}
                    {Array.from({ length: (7 - ((lead + mo.days) % 7)) % 7 }, (_, i) => <span key={`y${i}`} className="bg-[#FBF9F5]" />)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* Outside supplier in these two months */}
      <section className="border border-bt-sand bg-white">
        <h2 className="m-0 border-b border-bt-sand px-5 py-3 font-serif text-[22px] text-bt-navy">Con proveedor externo · {months[0].title} – {months[1].title}</h2>
        {(() => {
          const list = active.filter((u) => u.target === "ext" && u.from < months[1].to && u.to > months[0].from).sort((a, b) => a.from.localeCompare(b.from));
          if (!list.length) return <p className="m-0 px-5 py-4 text-[14px] text-bt-charcoal-light">Ningún pedido va con el proveedor externo en estos meses.</p>;
          return list.map((u) => (
            <a key={u.unit} href={`#u-${u.unit}`} className="grid grid-cols-[170px_1fr_110px] gap-3 border-t border-bt-sand/60 px-5 py-2.5 text-[13.5px] text-bt-charcoal no-underline first:border-t-0 hover:bg-bt-cream/50">
              <span className="text-bt-navy">{d(u.from)} → {d(u.to)}</span>
              <span><b className="font-semibold text-bt-navy">{u.guest}</b> · {u.villa} · {u.size} pasajeros{u.suggested ? " · sugerido" : ""}</span>
              <span className="text-right font-semibold text-bt-navy">{mxn(u.amount)}</span>
            </a>
          ));
        })()}
      </section>

      {/* Deliveries and pick-ups */}
      <section className="border border-bt-sand bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bt-sand px-5 py-3">
          <h2 className="m-0 font-serif text-[22px] text-bt-navy">Entregas y recolecciones · próximos 14 días</h2>
          <span className="flex items-center gap-3">
            {mailState && <span className={`text-[12.5px] ${mailState.startsWith("No") ? "text-[#8A4B12]" : "text-[#1F6B3A]"}`} aria-live="polite">{mailState}</span>}
            <button type="button" onClick={sendToAndres} disabled={mailState === "Enviando…"} className="min-h-[38px] border border-bt-navy bg-white px-4 text-[12px] font-semibold uppercase tracking-[0.1em] text-bt-navy hover:bg-bt-cream disabled:opacity-60">
              Enviar a Andrés · 7 días
            </button>
          </span>
        </div>
        <p className="m-0 border-b border-bt-sand/60 bg-bt-cream/40 px-5 py-2 text-[12.5px] text-bt-charcoal-light">
          Andrés también recibe un correo automático: los domingos con la semana que viene, y cada tarde con lo del día siguiente (solo si hay algo). Solo incluye carritos asignados, no sugeridos.
        </p>
        {movesByDay.length === 0 && <p className="px-5 py-5 text-[14px] text-bt-charcoal-light">No hay entregas ni recolecciones de nuestros carritos en los próximos 14 días.</p>}
        {movesByDay.map(([day, list]) => (
          <div key={day}>
            <p className="m-0 border-t border-bt-sand bg-bt-cream/50 px-5 py-2 font-serif text-[16px] text-bt-navy">{dayTitle(day)}</p>
            {list.map((x) => (
              <div key={`${x.kind}-${x.u.unit}`} className="grid grid-cols-[110px_110px_1fr] items-center gap-3 border-t border-bt-sand/60 px-5 py-2.5 text-[13.5px]">
                <span className={`font-semibold ${x.kind === "Entregar" ? "text-[#1F6B3A]" : "text-bt-gold-text"}`}>{x.kind}</span>
                <span className="font-semibold text-bt-navy">{TARGET_LABEL[x.u.target]}</span>
                <span>
                  {x.kind === "Entregar" ? "a" : "en"} <b className="font-semibold text-bt-navy">{x.u.villa}</b> · {x.u.guest}
                  {x.u.suggested && <span className="ml-2 text-[12px] text-[#8A4B12]">(sugerido, falta asignar)</span>}
                </span>
              </div>
            ))}
          </div>
        ))}
      </section>

      {/* Requests */}
      <section className="border border-bt-sand bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bt-sand px-5 py-3">
          <h2 className="m-0 font-serif text-[22px] text-bt-navy">Pedidos de carrito adicional</h2>
          <label className="flex items-center gap-2 text-[13px] text-bt-charcoal-light">
            <input type="checkbox" checked={showPast} onChange={() => setShowPast(!showPast)} className="h-4 w-4 accent-bt-navy" />
            Incluir pedidos pasados
          </label>
        </div>
        <div className="hidden grid-cols-[140px_1.2fr_105px_105px_2.3fr_130px] gap-4 bg-bt-cream px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-charcoal-light lg:grid">
          <span>Fechas</span><span>Huésped</span><span>Pidió</span><span>Cobro</span><span>Va con</span><span>Estado</span>
        </div>
        {listed.length === 0 && <p className="px-5 py-6 text-[14px] text-bt-charcoal-light">Ningún huésped ha pedido un carrito adicional.</p>}
        {listed.map((u) => {
          const off = isOff(u.status);
          return (
            <div key={u.unit} id={`u-${u.unit}`} className={`grid scroll-mt-24 grid-cols-1 gap-2 border-t border-bt-sand/70 px-5 py-3 text-[13.5px] lg:grid-cols-[140px_1.2fr_105px_105px_2.3fr_130px] lg:items-start lg:gap-4 ${off ? "opacity-60" : ""}`}>
              <span className="flex flex-col">
                <span className="text-bt-navy">{d(u.from)} → {d(u.to)}</span>
                <span className="text-[12px] text-bt-charcoal-light">{u.days} {u.days === 1 ? "día" : "días"}</span>
              </span>
              <span className="flex flex-col">
                <Link href={`/concierge/${encodeURIComponent(u.reservationId)}`} className="font-semibold text-bt-navy no-underline hover:underline">{u.guest}</Link>
                <span className="text-[12px] text-bt-charcoal-light">{[u.villa, u.bookingId].filter(Boolean).join(" · ")}</span>
                {u.manual ? (
                  <span className="text-[12px] text-bt-gold-text">
                    Agregado por el concierge ·{" "}
                    <button type="button" onClick={() => removeRequest(u)} className="text-bt-charcoal-light underline underline-offset-2 hover:text-[#8A4B12]">Borrar</button>
                  </span>
                ) : (
                  <span className="text-[12px] text-bt-charcoal-light">De la guía de llegada</span>
                )}
              </span>
              <span className="flex flex-col">
                <span className="text-bt-navy">{u.size} pasajeros</span>
                {u.of > 1 && <span className="text-[12px] text-bt-charcoal-light">carrito {u.n} de {u.of}</span>}
              </span>
              <span className="flex flex-col">
                <span className="font-semibold text-bt-navy">{mxn(u.amount)}</span>
                <span className="text-[12px] text-bt-charcoal-light">{mxn(u.amount / u.days)}/día</span>
              </span>
              <span className="flex flex-col gap-1.5">
                {off ? (
                  <span className="text-[12.5px] text-bt-charcoal-light">{u.status === "cancelled" ? "Cancelado" : "No disponible"}: no usa carrito.</span>
                ) : (
                  <>
                    <span className="flex flex-wrap gap-1.5" role="group" aria-label={`Carrito para ${u.guest}`}>
                      {(["c1", "c2", "ext"] as CartTarget[]).map((t) => (
                        <button key={t} type="button" aria-pressed={u.target === t} onClick={() => assign(u, u.assigned === t ? "" : t)} className={seg(u.target === t, u.suggested)}>
                          {t === "ext" ? "Externo" : TARGET_LABEL[t]}
                        </button>
                      ))}
                    </span>
                    {u.suggested ? (
                      <span className="flex flex-wrap items-center gap-2 text-[12px] text-bt-charcoal-light">
                        Sugerido: {TARGET_LABEL[u.target]}
                        <button type="button" onClick={() => assign(u, u.target)} className="font-semibold text-bt-navy underline underline-offset-2">Confirmar</button>
                      </span>
                    ) : (
                      <span className="text-[12px] text-bt-charcoal-light">Asignado · toca de nuevo para volver a la sugerencia</span>
                    )}
                    {u.upgraded && <span className="text-[12px] text-[#1F6B3A]">Se manda nuestro carrito de 6 y se cobra como de 4 pasajeros.</span>}
                    {u.warnings.map((w) => (
                      <span key={w} className="text-[12px] font-semibold text-[#8A4B12]">⚠ {w}</span>
                    ))}
                  </>
                )}
              </span>
              <span>
                <StatusSelect label={`Estado del carrito de ${u.guest}`} value={u.status} onChange={(v) => setStatus(u, v)} />
              </span>
            </div>
          );
        })}
      </section>

      {/* Add a request */}
      <section className="border border-bt-sand bg-white">
        <h2 className="m-0 border-b border-bt-sand px-5 py-3 font-serif text-[22px] text-bt-navy">Agregar un pedido de carrito</h2>
        <p className="m-0 px-5 pt-3 text-[13.5px] text-bt-charcoal-light">Para huéspedes que lo piden por WhatsApp, correo o durante su estancia. Se agrega a la renta (aparece en Servicios y en el estado de cuenta) con el precio de la temporada; el costo se puede cambiar en la renta.</p>
        <div className="flex flex-wrap items-end gap-3 px-5 py-4">
          <Field label="Renta" className="min-w-[240px] flex-1">
            <Dropdown label="Renta" value={req.rental} placeholder="Elige la renta…" options={rentals.map((r) => ({ value: r.id, label: r.label }))} onChange={(v) => pickRental(v)} />
          </Field>
          <Field label="Tamaño" className="w-[150px]">
            <Dropdown label="Tamaño" value={req.size} options={[{ value: "6", label: "6 pasajeros" }, { value: "4", label: "4 pasajeros" }]} onChange={(v) => setReq({ ...req, size: v as "4" | "6" })} />
          </Field>
          <Field label="Cantidad" className="w-[90px]">
            <Dropdown label="Cantidad" value={req.qty} options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))} onChange={(v) => setReq({ ...req, qty: v })} />
          </Field>
          <Field label="Entrega">
            <DateField label="Entrega" value={req.from} onChange={(v) => setReq({ ...req, from: v, to: req.to && req.to <= v ? "" : req.to })} />
          </Field>
          <Field label="Recolección">
            <DateField label="Recolección" alignRight value={req.to} min={req.from ? addDay(req.from) : undefined} onChange={(v) => setReq({ ...req, to: v })} />
          </Field>
          <button type="button" onClick={addRequest} disabled={adding} className="min-h-[42px] bg-bt-navy px-4 text-[12px] font-semibold uppercase tracking-[0.1em] text-white disabled:opacity-60">
            {adding ? "Agregando…" : "Agregar"}
          </button>
        </div>
        {reqPrice > 0 && (
          <p className="m-0 px-5 pb-4 text-[13px] text-bt-charcoal-light">
            {req.qty} × {req.size} pasajeros · {reqDays} {reqDays === 1 ? "día" : "días"} · {mxn(reqPrice)} por carrito{req.qty > 1 ? ` · ${mxn(reqPrice * req.qty)} en total` : ""}
          </p>
        )}
      </section>

      {/* Blocks */}
      <section className="border border-bt-sand bg-white">
        <h2 className="m-0 border-b border-bt-sand px-5 py-3 font-serif text-[22px] text-bt-navy">Bloquear un carrito</h2>
        <p className="m-0 px-5 pt-3 text-[13.5px] text-bt-charcoal-light">Para mantenimiento, reparación o uso propio: esos días el carrito no se sugiere a ningún huésped.</p>
        <div className="flex flex-wrap items-end gap-3 px-5 py-4">
          <Field label="Carrito" className="w-[150px]">
            <Dropdown label="Carrito" value={blk.cart} options={FLEET.map((c) => ({ value: c.id as FleetId, label: c.name }))} onChange={(v) => setBlk({ ...blk, cart: v })} />
          </Field>
          <Field label="Desde">
            <DateField label="Desde" value={blk.from} onChange={(v) => setBlk({ ...blk, from: v, to: blk.to && blk.to < v ? "" : blk.to })} />
          </Field>
          <Field label="Hasta (incluido)">
            <DateField label="Hasta" alignRight value={blk.to} min={blk.from || undefined} onChange={(v) => setBlk({ ...blk, to: v })} />
          </Field>
          <Field label="Motivo" className="min-w-[220px] flex-1">
            <input value={blk.reason} onChange={(e) => setBlk({ ...blk, reason: e.target.value })} placeholder="ej. servicio de baterías" className="min-h-[42px] border border-bt-sand-dark px-3 text-[14px] text-bt-navy outline-none focus:border-bt-navy" />
          </Field>
          <button type="button" onClick={addBlock} className="min-h-[42px] bg-bt-navy px-4 text-[12px] font-semibold uppercase tracking-[0.1em] text-white">Bloquear</button>
        </div>
        {fleet.blocks.filter((b) => b.to >= today).length > 0 && (
          <ul className="m-0 list-none border-t border-bt-sand p-0">
            {fleet.blocks.filter((b) => b.to >= today).sort((a, b) => a.from.localeCompare(b.from)).map((b) => (
              <li key={b._key} className="flex flex-wrap items-center justify-between gap-3 border-t border-bt-sand/60 px-5 py-2.5 text-[13.5px] first:border-t-0">
                <span><b className="font-semibold text-bt-navy">{TARGET_LABEL[b.cart]}</b> · {d(b.from)} → {d(b.to)}{b.reason ? ` · ${b.reason}` : ""}</span>
                <button type="button" onClick={() => removeBlock(b)} className="text-[13px] text-bt-charcoal-light underline underline-offset-2 hover:text-bt-navy">Quitar</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="m-0 text-[12px] text-bt-charcoal-light">
        Tarifas por día: temporada alta (1 nov – 30 abr) 4 pasajeros {mxn(GOLF_CARTS.high["4"])}, 6 pasajeros {mxn(GOLF_CARTS.high["6"])} · temporada baja (1 may – 31 oct) {mxn(GOLF_CARTS.low["4"])} y {mxn(GOLF_CARTS.low["6"])}. El cobro usa el costo del servicio en la renta si el concierge lo cambió. El estado es el mismo que en la renta y en Servicios.
      </p>
    </div>
  );
}
