"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { STATUS_LABEL, STATUS_ORDER, STATUS_STYLE, isOff, asksBooking, isBookable, setBooking, clearBooking, type ConciergeService, type ServiceStatus } from "@/lib/conciergeServices";
import StatusSelect from "../StatusSelect";
import BookingPicker, { BookingCell } from "../BookingPicker";
import { parseTime } from "@/lib/arrival";
import { CATEGORIES, type ServiceCategory } from "@/lib/serviceCategories";

export type BoardItem = {
  id: string;
  bookingId: string;
  guest: string;
  villa: string;
  people: string;
  stay: string;
  checkIn: string;
  checkOut: string;
  key: string;
  name: string;
  detail: string;
  when: string;
  date: string;
  status: ServiceStatus;
  notes: string;
  category: ServiceCategory;
  categoryLabel: string;
} & Pick<ConciergeService, "source" | "asked" | "setDate" | "setTime" | "guestWhen" | "guestSortDate" | "cart">;

type Range = "today" | "7" | "30" | "all";
type StatusFilter = "all" | "open" | ServiceStatus;


const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const dayTitle = (d: string) => {
  const s = new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** "sáb 19 de dic · aterriza 12:26 pm" → "aterriza 12:26 pm" (the date is already in the day title) */
const timeOf = (when: string) => when.replace(/^\s*[a-záéíóú]{2,4}\.?,?\s+\d{1,2}(\s+de)?\s+[a-záéíóú]{3,}\.?\s*·?\s*/i, "").trim();

/** Minutes of the time in the text, to sort the day (without a time, last). */
const minsOf = (when: string) => parseTime(/\d{1,2}(:\d{2})?\s*[ap]\.?\s*m\.?/i.exec(when)?.[0] || "") ?? 2000;

const STATUS_OPTIONS: { value: StatusFilter; label: string; dot?: string }[] = [
  { value: "all", label: "Todos" },
  { value: "open", label: "Por confirmar (pendiente o solicitado)" },
  ...STATUS_ORDER.map((s) => ({ value: s as StatusFilter, label: STATUS_LABEL[s], dot: STATUS_STYLE[s] })),
];

/** Status filter in the panel's style (instead of the browser's own list). */
function StatusPicker({ value, onChange }: { value: StatusFilter; onChange: (v: StatusFilter) => void }) {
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
  const current = STATUS_OPTIONS.find((o) => o.value === value) || STATUS_OPTIONS[0];
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex min-h-[38px] min-w-[190px] items-center justify-between gap-3 border border-bt-sand-dark bg-white px-3 text-[13px] text-bt-navy"
      >
        <span className="flex items-center gap-2">
          {current.dot && <span className={`inline-block h-2.5 w-2.5 rounded-full ${current.dot}`} />}
          {current.value === "open" ? "Por confirmar" : current.label}
        </span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={open ? "rotate-180" : ""}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 z-20 mt-1 w-[290px] border border-bt-sand-dark bg-white py-1 shadow-[0_10px_28px_rgba(30,58,95,0.14)]">
          {STATUS_OPTIONS.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] ${o.value === value ? "bg-bt-cream font-semibold text-bt-navy" : "text-bt-charcoal hover:bg-bt-cream/70"}`}
              >
                <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${o.dot || "border border-bt-sand-dark"}`} />
                <span className="flex-1">{o.label}</span>
                {o.value === value && <span className="text-bt-gold-text">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ServicesBoard({ items: initial, demo }: { items: BoardItem[]; demo: boolean }) {
  const [items, setItems] = useState(initial);
  // Opens on transfers (or the first kind of service there is)
  const [cat, setCat] = useState<ServiceCategory | "all">(() => (initial.some((x) => x.category === "transfers") ? "transfers" : initial[0]?.category || "all"));
  const [range, setRange] = useState<Range>("30");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [q, setQ] = useState("");
  const [printNotes, setPrintNotes] = useState(false);
  const [saving, setSaving] = useState<Record<string, "saving" | "saved" | "error">>({});
  const today = iso(new Date());
  const end = range === "today" ? today : range === "7" ? plus(7) : range === "30" ? plus(30) : "9999-12-31";

  const inRange = (x: BoardItem) => x.date >= today && x.date <= end;
  const counts = useMemo(() => {
    const m: Partial<Record<ServiceCategory | "all", number>> = {};
    for (const x of items) if (inRange(x)) { m[x.category] = (m[x.category] || 0) + 1; m.all = (m.all || 0) + 1; }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, range]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items
      .filter((x) => inRange(x))
      .filter((x) => cat === "all" || x.category === cat)
      .filter((x) => status === "all" || (status === "open" ? x.status === "pending" || x.status === "requested" : x.status === status))
      .filter((x) => !term || `${x.guest} ${x.villa} ${x.bookingId} ${x.name} ${x.detail}`.toLowerCase().includes(term))
      .sort((a, b) => a.date.localeCompare(b.date) || minsOf(a.when) - minsOf(b.when) || a.guest.localeCompare(b.guest));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, cat, range, status, q]);

  const days = useMemo(() => {
    const m = new Map<string, BoardItem[]>();
    for (const x of shown) { if (!m.has(x.date)) m.set(x.date, []); m.get(x.date)!.push(x); }
    return [...m.entries()];
  }, [shown]);

  const idOf = (x: BoardItem) => `${x.id}|${x.key}`;
  const [bookingId, setBookingId] = useState("");
  const bookingOf = items.find((x) => idOf(x) === bookingId);
  const save = async (x: BoardItem, change: { status?: ServiceStatus; notes?: string; booking?: { date: string; time: string } | null }) => {
    const { booking, ...rest } = change;
    // The board calls the day "date"; the services call it "sortDate"
    const withBooking = (y: BoardItem): BoardItem => {
      if (booking === undefined) return y;
      const s = { ...y, sortDate: y.date };
      const { sortDate, ...z } = booking ? setBooking(s, booking.date, booking.time) : clearBooking(s);
      return { ...z, date: sortDate };
    };
    setItems((list) => list.map((y) => (idOf(y) === idOf(x) ? { ...withBooking(y), ...rest } : y)));
    if (demo) return;
    setSaving((s) => ({ ...s, [idOf(x)]: "saving" }));
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(x.id)}/service`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: x.key, ...change }),
      });
      if (res.status === 401) { window.location.href = "/concierge/login"; return; }
      setSaving((s) => ({ ...s, [idOf(x)]: res.ok ? "saved" : "error" }));
    } catch {
      setSaving((s) => ({ ...s, [idOf(x)]: "error" }));
    }
  };

  // Filters: only the kinds of service some rental actually has (fixed groups first, then each activity, then "Otros")
  const filters = useMemo(() => {
    const seen = new Map<string, string>();
    for (const x of items) if (x.date >= today && !seen.has(x.category)) seen.set(x.category, x.categoryLabel);
    const fixed = CATEGORIES.filter((c) => c.key !== "other" && seen.has(c.key)).map((c) => ({ key: c.key, label: c.label }));
    const acts = [...seen.entries()].filter(([k]) => k.startsWith("act:")).map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, "es"));
    const other = seen.has("other") ? [{ key: "other", label: "Otros" }] : [];
    return [...fixed, ...acts, ...other];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const catLabel = cat === "all" ? "Todos los servicios" : filters.find((c) => c.key === cat)?.label || "";
  const rangeLabel = { today: "Hoy", "7": "Próximos 7 días", "30": "Próximos 30 días", all: "Todos los próximos" }[range];
  const btn = (on: boolean) => `min-h-[38px] border px-3.5 text-[13px] ${on ? "border-bt-navy bg-bt-navy font-semibold text-white" : "border-bt-sand-dark bg-white text-bt-navy"}`;

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-5 pb-16 pt-8 sm:px-6 print:max-w-none print:gap-2 print:p-0">
      {demo && <p className="border-l-2 border-bt-gold bg-white px-4 py-3 text-[14px] print:hidden">Vista de prueba con datos de ejemplo: los cambios no se guardan.</p>}

      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="m-0 font-serif text-[44px] font-medium leading-none text-bt-navy">Servicios</h1>
          <p className="m-0 mt-2 text-[14px] text-bt-charcoal-light">Todo lo que pidieron los huéspedes, por proveedor. Toca el estado para cambiarlo.</p>
        </div>
        <label className="flex min-h-[44px] w-full items-center border border-bt-sand-dark bg-white px-3 sm:w-[300px]">
          <span className="sr-only">Buscar</span>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5A5E65" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar huésped, villa o servicio" className="ml-2 w-full border-0 bg-transparent text-[14px] outline-none" />
        </label>
      </div>

      {/* Category */}
      <div className="flex flex-wrap gap-2 print:hidden" role="group" aria-label="Tipo de servicio">
        {filters.map((c) => (
          <button key={c.key} type="button" onClick={() => setCat(c.key)} aria-pressed={cat === c.key} className={btn(cat === c.key)}>
            {c.label} <span className={cat === c.key ? "text-bt-gold-light" : "text-bt-charcoal-light"}>({counts[c.key] || 0})</span>
          </button>
        ))}
        <button type="button" onClick={() => setCat("all")} aria-pressed={cat === "all"} className={btn(cat === "all")}>
          Todos <span className={cat === "all" ? "text-bt-gold-light" : "text-bt-charcoal-light"}>({counts.all || 0})</span>
        </button>
      </div>

      {/* Dates + status + print */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-bt-sand py-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-bt-gold-text">Fechas</span>
          {(["today", "7", "30", "all"] as Range[]).map((k) => (
            <button key={k} type="button" onClick={() => setRange(k)} aria-pressed={range === k} className={btn(range === k)}>
              {{ today: "Hoy", "7": "7 días", "30": "30 días", all: "Todos los próximos" }[k]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-bt-gold-text">Estado</span>
          <StatusPicker value={status} onChange={setStatus} />
          <label className="ml-2 flex items-center gap-1.5 text-[13px] text-bt-charcoal-light">
            <input type="checkbox" checked={printNotes} onChange={() => setPrintNotes(!printNotes)} className="h-4 w-4 accent-bt-navy" />
            Notas en el PDF
          </label>
          <button type="button" onClick={() => window.print()} className="min-h-[38px] bg-bt-navy px-4 text-[12px] font-semibold uppercase tracking-[0.1em] text-white">
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Print header (for the supplier) */}
      <div className="hidden print:block">
        <p className="m-0 text-[10px] font-semibold tracking-[0.24em] text-bt-gold-text">BEYOND TRAVELING · CONCIERGE</p>
        <p className="m-0 font-serif text-[22px] text-bt-navy">{catLabel}</p>
        <p className="m-0 text-[11px] text-bt-charcoal-light">{rangeLabel} · {shown.length} servicio{shown.length === 1 ? "" : "s"} · impreso el {new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}</p>
      </div>

      {/* List */}
      <div className="border border-bt-sand bg-white print:border-0">
        <div className="hidden grid-cols-[160px_1.25fr_2fr_120px_1.3fr_28px] gap-4 bg-bt-cream px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-charcoal-light lg:grid print:grid print:grid-cols-[90px_1.2fr_2.2fr_1.2fr] print:px-0 print:text-[9px]">
          <span>Hora</span><span>Huésped</span><span>Servicio y detalle</span><span className="print:hidden">Estado</span><span className={printNotes ? "" : "print:hidden"}>Notas</span><span className="print:hidden" />
        </div>
        {days.length === 0 && <p className="px-6 py-8 text-[15px] text-bt-charcoal-light">No hay servicios de este tipo en estas fechas.</p>}
        {days.map(([d, list]) => (
          <div key={d} className="break-inside-avoid">
            <p className="m-0 border-t border-bt-sand bg-bt-cream/50 px-5 py-2 font-serif text-[17px] text-bt-navy print:bg-transparent print:px-0 print:py-1 print:text-[13px]">
              {dayTitle(d)} <span className="font-sans text-[12px] text-bt-charcoal-light">· {list.length}</span>
            </p>
            {list.map((x) => {
              const st = saving[idOf(x)];
              return (
                <div key={idOf(x)} className="grid grid-cols-1 gap-2 border-t border-bt-sand/70 px-5 py-3 text-[13.5px] lg:grid-cols-[160px_1.25fr_2fr_120px_1.3fr_28px] lg:items-start lg:gap-4 print:grid print:grid-cols-[90px_1.2fr_2.2fr_1.2fr] print:gap-3 print:px-0 print:py-1.5 print:text-[10.5px]">
                  {isBookable(x) ? (
                    <BookingCell s={x} onOpen={() => setBookingId(idOf(x))} />
                  ) : (
                    <span className="text-bt-charcoal">{timeOf(x.when) || "—"}</span>
                  )}
                  <span className="flex flex-col">
                    <Link href={`/concierge/${encodeURIComponent(x.id)}`} className="font-semibold text-bt-navy no-underline hover:underline">{x.guest}</Link>
                    <span className="text-[12px] text-bt-charcoal-light print:text-[9.5px]">{[x.villa, x.people, x.bookingId].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="flex flex-col">
                    <span className={`font-semibold ${isOff(x.status) ? "text-bt-charcoal-light line-through" : "text-bt-navy"}`}>{x.name}</span>
                    {x.detail && x.detail !== "—" && <span className="text-[12.5px] text-bt-charcoal-light print:text-[9.5px]">{x.detail}</span>}
                    {cat === "all" && <span className="text-[11px] uppercase tracking-[0.1em] text-bt-gold-text print:hidden">{x.categoryLabel}</span>}
                  </span>
                  <span className="print:hidden">
                    <StatusSelect label={`Estado de ${x.name} · ${x.guest}`} value={x.status} onChange={(v) => { save(x, { status: v }); if (v === "confirmed" && asksBooking(x)) setBookingId(idOf(x)); }} />
                  </span>
                  <span className={printNotes ? "" : "print:hidden"}>
                    <input
                      aria-label={`Notas de ${x.name} · ${x.guest}`}
                      defaultValue={x.notes}
                      placeholder="Agregar nota"
                      onBlur={(e) => { if (e.target.value !== x.notes) save(x, { notes: e.target.value }); }}
                      className="min-h-[36px] w-full border border-bt-sand-dark px-2.5 text-[13px] print:hidden"
                    />
                    <span className="hidden print:inline">{x.notes}</span>
                  </span>
                  <span className="text-[12px] print:hidden" aria-live="polite">
                    {st === "saving" ? "…" : st === "saved" ? <span className="text-[#1F6B3A]">✓</span> : st === "error" ? <span title="No se pudo guardar" className="text-[#8A4B12]">!</span> : ""}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {bookingOf && (
        <BookingPicker
          key={bookingId}
          s={bookingOf}
          subtitle={[bookingOf.guest, bookingOf.villa, bookingOf.detail !== "—" ? bookingOf.detail : ""].filter(Boolean).join(" · ")}
          checkIn={bookingOf.checkIn}
          checkOut={bookingOf.checkOut}
          onClose={() => setBookingId("")}
          onClear={() => { save(bookingOf, { booking: null }); setBookingId(""); }}
          onSave={(date, time, confirm) => { save(bookingOf, { booking: { date, time }, ...(confirm ? { status: "confirmed" as const } : {}) }); setBookingId(""); }}
        />
      )}
      <p className="m-0 text-[12px] text-bt-charcoal-light print:hidden">
        El PDF no incluye correos ni teléfonos de los huéspedes, ni costos. Los cambios de estado y notas se guardan en la renta.
      </p>
    </div>
  );
}
