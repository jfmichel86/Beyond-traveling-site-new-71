"use client";

// The guide closes 5 days before arrival. Here the concierge opens some sections again (or the whole guide, when the
// guest never sent it) until a date, so the guest makes the changes. Nothing is emailed: the concierge sends the link.
import React, { useState } from "react";
import { GUIDE_SECTIONS, addDays, fmtDate, type GuideOpen, type GuideSection } from "@/lib/arrival";
import { capDates } from "../BookingPicker";

export type GuideOpenProps = {
  id: string;
  demo: boolean;
  open: GuideOpen | null;
  /** The guest already sent the guide: only the chosen sections open. Otherwise, the whole guide. */
  submitted: boolean;
  closedOn: string;
  today: string;
  checkIn: string;
  checkOut: string;
  guest: string;
  phone: string;
  link: string;
  es: boolean;
  /** "Vie 25 de Dic, 4:10 pm" when the guest sent changes after it was opened, or "". */
  changedAt: string;
};

export default function GuideOpenCard(p: GuideOpenProps) {
  const [open, setOpen] = useState<GuideOpen | null>(p.open);
  const [editing, setEditing] = useState(false);
  const [sections, setSections] = useState<GuideSection[]>(p.open?.sections || []);
  const days: string[] = [];
  for (let d = p.today; d <= p.checkOut && days.length < 6; d = addDays(d, 1)) days.push(d);
  const [until, setUntil] = useState(p.open?.until || days[Math.min(1, days.length - 1)] || p.today);
  const [state, setState] = useState<"" | "working" | "error">("");
  const [copied, setCopied] = useState(false);

  const day = (d: string) => capDates(fmtDate(d, true));
  const chosen = p.submitted ? sections : GUIDE_SECTIONS.map((x) => x.key);
  const names = (list: GuideSection[], es = true) => {
    const n = GUIDE_SECTIONS.filter((x) => list.includes(x.key)).map((x) => (es ? x.es : x.en));
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} ${es ? "y" : "and"} ${n[n.length - 1]}` : n[0] || "";
  };

  const save = async (close = false) => {
    setState("working");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/guide-open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(close ? { close: true } : { sections: chosen, until }),
      });
      if (res.status === 401) { window.location.href = "/concierge/login"; return; }
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; open?: GuideOpen | null };
      if (!res.ok || !json.ok) throw new Error();
      setOpen(json.open || null);
      setEditing(false);
      setState("");
    } catch {
      setState("error");
    }
  };

  const first = p.guest.trim().split(/\s+/)[0] || "";
  const message = !open ? "" : p.es
    ? `Hola ${first}, ${p.submitted ? `abrimos tu guía de llegada para que puedas hacer cambios en: ${names(open.sections)}` : "abrimos tu guía de llegada para que puedas llenarla"}. Tienes hasta el ${day(open.until)}. Al final, toca “${p.submitted ? "Enviar mis cambios a mi concierge" : "Confirmar y enviar a mi concierge"}”: ${p.link}`
    : `Hi ${first}, we've opened your arrival guide so you can ${p.submitted ? `make changes to: ${names(open.sections, false)}` : "fill it in"}. You have until ${fmtDate(open.until)}. At the end, tap “${p.submitted ? "Send my changes to my concierge" : "Confirm & send to my concierge"}”: ${p.link}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Copia el mensaje:", message); }
  };

  const chip = (on: boolean) => `min-h-[42px] border px-3.5 text-[13px] font-semibold ${on ? "border-bt-navy bg-bt-navy text-white" : "border-bt-sand-dark bg-white text-bt-navy"}`;
  const label = "m-0 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-charcoal-light";
  const form = !open || editing;

  return (
    <div className={`border bg-white px-5 py-4 sm:px-6 ${open ? "border-bt-gold" : "border-bt-sand"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 font-serif text-[24px] font-medium text-bt-navy">Cambios del huésped en su guía</h2>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${open ? "bg-[#DDEEDF] text-[#1F6B3A]" : "bg-bt-sand text-[#4A4E55]"}`}>
          {open ? `Abierta hasta el ${day(open.until)}` : `Cerrada desde el ${day(p.closedOn)}`}
        </span>
      </div>

      {open && !editing && (
        <>
          <p className="m-0 mt-2 text-[14px]">
            El huésped puede cambiar: <b className="font-semibold text-bt-navy">{p.submitted ? names(open.sections) : "toda la guía"}</b>. Se cierra sola al terminar ese día.
          </p>
          {p.changedAt ? (
            <p className="m-0 mt-2 w-fit bg-[#FBEBD3] px-3 py-2 text-[13.5px] font-semibold text-[#8A4B12]">El huésped envió cambios · {p.changedAt}. Revisa el Itinerario PDF y avisa a la cocina si cambiaron las comidas.</p>
          ) : (
            <p className="m-0 mt-1 text-[13px] text-bt-charcoal-light">Todavía no envía cambios. Mándale el enlace: no se envía ningún correo automático.</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {p.phone && (
              <a href={`https://wa.me/${p.phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener" className="flex min-h-[42px] items-center bg-bt-navy px-4 text-[13px] font-semibold text-white no-underline">
                Enviar por WhatsApp
              </a>
            )}
            <button type="button" onClick={copy} className="min-h-[42px] border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy">{copied ? "Mensaje copiado ✓" : "Copiar mensaje con el enlace"}</button>
            <button type="button" onClick={() => { setSections(open.sections); setUntil(open.until); setEditing(true); }} className="min-h-[42px] text-[13px] font-semibold text-bt-navy underline underline-offset-4">Cambiar</button>
            <button type="button" disabled={state === "working"} onClick={() => save(true)} className="min-h-[42px] text-[13px] text-[#8A4B12] underline underline-offset-4 disabled:opacity-50">Cerrar ahora</button>
          </div>
        </>
      )}

      {form && (
        <div className="mt-3 flex flex-col gap-4">
          {p.submitted ? (
            <div>
              <p className={label}>¿Qué puede cambiar el huésped?</p>
              <div className="flex flex-wrap gap-2">
                {GUIDE_SECTIONS.map((x) => {
                  const on = sections.includes(x.key);
                  return <button key={x.key} type="button" aria-pressed={on} className={chip(on)} onClick={() => setSections((l) => (on ? l.filter((k) => k !== x.key) : [...l, x.key]))}>{on ? "✓ " : ""}{x.es}</button>;
                })}
              </div>
              <p className="m-0 mt-2 text-[13px] text-bt-charcoal-light">
                {sections.includes("meals") && !sections.includes("group")
                  ? <b className="font-semibold text-[#8A4B12]">Si cambió el número de personas, abre también “Tu grupo”: los platillos se cuentan con esa lista.</b>
                  : "Lo demás se queda como está. Los servicios Solicitados o Confirmados siguen bloqueados; en las comidas confirmadas solo se pueden ajustar los platillos."}
              </p>
            </div>
          ) : (
            <p className="m-0 text-[14px]">El huésped no ha enviado su guía, así que se abre completa para que pueda llenarla.</p>
          )}
          <div>
            <p className={label}>Abierta hasta el final del día</p>
            <div className="flex flex-wrap gap-2">
              {days.map((d) => <button key={d} type="button" aria-pressed={until === d} className={chip(until === d)} onClick={() => setUntil(d)}>{d === p.today ? "Hoy" : d === addDays(p.today, 1) ? `Mañana · ${day(d)}` : day(d)}{d === p.checkIn ? " · llegada" : ""}</button>)}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={!chosen.length || state === "working"} onClick={() => save()} className="min-h-[44px] bg-bt-navy px-5 text-[13px] font-semibold text-white disabled:opacity-40">
              {state === "working" ? "Guardando…" : editing ? "Guardar" : "Abrir al huésped"}
            </button>
            {editing && <button type="button" onClick={() => setEditing(false)} className="min-h-[44px] text-[13px] text-bt-navy underline underline-offset-4">Cancelar</button>}
          </div>
        </div>
      )}
      {state === "error" && <p role="alert" className="m-0 mt-2 text-[13px] text-[#8A4B12]">No se pudo guardar. Revisa tu conexión e intenta de nuevo.</p>}
      {p.demo && <p className="m-0 mt-2 text-[12px] text-bt-charcoal-light">Vista de prueba: no se guarda.</p>}
    </div>
  );
}
