"use client";

// Day and time a reservation was booked for (activities, dinners, golf, celebrations and services added by hand).
// The guest only gives preferences; the concierge writes here what the supplier confirmed, and the itinerary uses it.
// Same cell and window in the rental and in "Servicios".
import React, { useEffect, useRef, useState } from "react";
import { addDays, fmtDate, fmtTime, parseTime, slotTime } from "@/lib/arrival";
import { isBookable, missingBooking, type ConciergeService } from "@/lib/conciergeServices";

export type Bookable = Pick<ConciergeService, "key" | "source" | "name" | "when" | "status" | "asked" | "setDate" | "setTime" | "guestWhen" | "cart" | "guestRemoved">;

export const capDates = (x: string) =>
  x.replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom|ene|feb|abr|may|jun|jul|ago|sept?|oct|nov|dic)(?=[^a-záéíóúñ]|$)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));

/** What the list shows under "Fecha y hora". */
export function BookingCell({ s, onOpen, children }: { s: Bookable; onOpen: () => void; children?: React.ReactNode }) {
  if (!isBookable(s)) return <>{children ?? <span className="text-[13px]">{s.when}</span>}</>;
  const asked = s.guestWhen && s.guestWhen !== s.when ? s.guestWhen : "";
  // Services added by hand: text typed there before the window existed is still shown
  const who = s.source === "manual" ? "Anotado:" : "Pidió:";
  return (
    <span className="flex w-full flex-col items-start gap-1">
      {s.setDate ? (
        <span className="text-[13px] font-semibold text-bt-navy">{capDates(s.when)}</span>
      ) : (
        children ?? (s.when ? <span className="text-[13px]"><span className="text-bt-charcoal-light">{who}</span> {capDates(s.when)}</span> : null)
      )}
      {asked && <span className="text-[12px] text-bt-charcoal-light print:hidden">{who} {capDates(asked)}</span>}
      {missingBooking(s) && <span className="w-fit rounded-sm bg-[#FBEBD3] px-1.5 py-[1px] text-[11.5px] font-semibold text-[#8A4B12] print:hidden">Falta el día y la hora</span>}
      <button type="button" onClick={onOpen} aria-label={`${s.setDate ? "Cambiar" : "Elegir"} día y hora: ${s.name || "servicio"}`} className="text-[12.5px] font-semibold text-bt-navy underline underline-offset-4 print:hidden">
        {s.setDate ? "Cambiar" : "Elegir día y hora"}
      </button>
    </span>
  );
}

export default function BookingPicker({ s, subtitle, checkIn, checkOut, onSave, onClear, onClose }: {
  s: Bookable;
  subtitle: string;
  checkIn: string;
  checkOut: string;
  /** confirm = also change the status to "Confirmado" */
  onSave: (date: string, time: string, confirm: boolean) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const asked = (s.asked || []).filter((x) => x.date);
  const only = asked.length === 1 ? asked[0] : null;
  const exact = (t: string) => (parseTime(t) === null ? "" : fmtTime(parseTime(t)!));
  const half = (t: string): "am" | "pm" | "" => (t === "Morning" ? "am" : t === "Afternoon" || t === "Evening" ? "pm" : exact(t) ? (exact(t).slice(-2) as "am" | "pm") : "");
  const start = s.setTime || (only ? exact(only.time) : "");
  const [date, setDate] = useState(s.setDate || only?.date || "");
  const [text, setText] = useState(start.replace(/\s*[ap]m$/, ""));
  const [ap, setAp] = useState<"am" | "pm" | "">(start ? (start.slice(-2) as "am" | "pm") : half(only?.time || asked[0]?.time || ""));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = scroll; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every day of the stay (and the day already chosen, if it's outside)
  const days: string[] = [];
  for (let d = checkIn; d && d <= checkOut && days.length < 62; d = addDays(d, 1)) days.push(d);
  if (date && !days.includes(date)) { days.push(date); days.sort(); }

  const typed = text.trim();
  const mins = parseTime(/[ap]/i.test(typed) ? typed : Number(typed.split(":")[0]) > 12 ? typed : ap ? `${typed} ${ap}` : "");
  const time = mins === null ? "" : fmtTime(mins);
  const bad = typed && !time ? (/^\d{1,2}(:\d{2})?$/.test(typed) ? "Elige am o pm." : "Escribe la hora así: 7:30") : "";
  const ready = !!date && !!time;
  const chip = (on: boolean) => `border text-[13px] ${on ? "border-bt-navy bg-bt-navy text-white" : "border-bt-sand-dark bg-white text-bt-navy hover:border-bt-navy"}`;
  const label = "m-0 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-charcoal-light";

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#1E2A3A]/50 sm:items-center sm:p-5 print:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="bk-title" className="flex max-h-[92vh] w-full max-w-[560px] flex-col bg-white outline-none">
        <div className="flex items-start justify-between gap-4 border-b border-bt-sand px-5 py-4 sm:px-6">
          <div>
            <h2 id="bk-title" className="m-0 font-serif text-[26px] font-medium leading-tight text-bt-navy">{s.name || "Servicio"}</h2>
            {subtitle && <p className="m-0 mt-1 text-[13px] text-bt-charcoal-light">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-bt-sand-dark text-[18px] leading-none text-bt-navy">×</button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
          {(s.setDate ? s.guestWhen : s.when) ? (
            <p className="m-0 bg-bt-cream px-4 py-3 text-[14px]"><b className="font-semibold text-bt-navy">{s.source === "manual" ? "Anotado:" : "El huésped pidió:"}</b> {capDates((s.setDate ? s.guestWhen : s.when) || "")}</p>
          ) : null}
          <div>
            <p className={label}>Día confirmado</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {days.map((d) => {
                const [w, n, m] = [
                  new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short" }).replace(".", ""),
                  Number(d.slice(8)),
                  new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { month: "short" }).replace(".", ""),
                ];
                const want = asked.find((x) => x.date === d);
                const on = d === date;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${fmtDate(d, true)}${want ? ", lo pidió el huésped" : ""}`}
                    onClick={() => { setDate(d); if (want && !typed) { const t = exact(want.time); if (t) setText(t.replace(/\s*[ap]m$/, "")); if (half(want.time)) setAp(half(want.time)); } }}
                    className={`flex min-h-[66px] flex-col items-center justify-center px-1 py-1.5 leading-tight ${chip(on)} ${want && !on ? "!border-bt-gold bg-bt-cream" : ""}`}
                  >
                    <span className="text-[11px]">{capDates(w)}</span>
                    <b className="text-[17px] font-semibold">{n}</b>
                    <span className="text-[10.5px]">{want ? (want.time ? slotTime(want.time, true) : "pidió") : capDates(m)}</span>
                  </button>
                );
              })}
            </div>
            {asked.length > 0 && <p className="m-0 mt-2 text-[12.5px] text-bt-charcoal-light">Con borde dorado: los días que prefiere el huésped.</p>}
          </div>
          <div>
            <label htmlFor="bk-time" className={`block ${label}`}>Hora confirmada</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="bk-time"
                value={text}
                onChange={(e) => { const v = e.target.value; setText(v); const m = /([ap])/i.exec(v); if (m) setAp(m[1].toLowerCase() === "a" ? "am" : "pm"); }}
                placeholder="7:30"
                autoComplete="off"
                className="min-h-[44px] w-[120px] border border-bt-sand-dark px-3 text-[16px]"
              />
              {(["am", "pm"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={ap === x} onClick={() => { setAp(x); setText((v) => v.replace(/\s*[ap]\.?\s*m?\.?\s*$/i, "")); }} className={`min-h-[44px] w-[56px] ${chip(ap === x)}`}>{x}</button>
              ))}
              {bad && <span className="text-[13px] text-[#8A4B12]" role="alert">{bad}</span>}
            </div>
          </div>
          <p className="m-0 text-[14px]" aria-live="polite">
            {ready ? <>En el itinerario: <b className="font-semibold text-bt-navy">{capDates(fmtDate(date, true))} · {time}</b></> : <span className="text-bt-charcoal-light">Elige el día y escribe la hora.</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-bt-sand px-5 py-4 sm:px-6">
          {s.setDate && <button type="button" onClick={onClear} className="mr-auto min-h-[44px] text-[13px] text-bt-charcoal-light underline underline-offset-4">Quitar día y hora</button>}
          {s.status !== "confirmed" && (
            <button type="button" disabled={!ready} onClick={() => onSave(date, time, false)} className="min-h-[44px] border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy disabled:opacity-40">Guardar sin confirmar</button>
          )}
          <button type="button" disabled={!ready} onClick={() => onSave(date, time, true)} className="min-h-[44px] bg-bt-navy px-5 text-[13px] font-semibold text-white disabled:opacity-40">
            {s.status === "confirmed" ? "Guardar" : "Guardar y confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}
