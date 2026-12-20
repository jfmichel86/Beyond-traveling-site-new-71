"use client";
// "Pendientes por correo": each thing the guest asked by email (added by the daily summary with Gemini,
// or by hand), with its own status. Resuelto / En espera / Deshacer, always saying who and when.
import React, { useState } from "react";
import { datePassed, type FollowupItem, type FollowupStatus } from "@/lib/followup";

const MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const dayOf = (ymd: string) => `${Number(ymd.slice(8, 10))} de ${MES[Number(ymd.slice(5, 7)) - 1]}`;

const when = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("es-MX", { timeZone: "America/Bahia_Banderas", weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(/,/g, "");
  const time = d.toLocaleTimeString("en-US", { timeZone: "America/Bahia_Banderas", hour: "numeric", minute: "2-digit" }).toLowerCase();
  return `${day.replace(/(^|\s)([a-záéíóú])/g, (_m, s: string, c: string) => s + c.toUpperCase()).replace(/ De /g, " de ")} · ${time}`;
};

export default function FollowupCard({ ownerId, initial, shared, isOwner }: { ownerId: string; initial: FollowupItem[]; shared: string[]; isOwner: boolean }) {
  const [items, setItems] = useState<FollowupItem[]>(initial);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [text, setText] = useState("");
  const [showDone, setShowDone] = useState(false);

  const act = async (action: "resolve" | "wait" | "open" | "undo" | "add", key = "") => {
    setBusy(key || action);
    setErr("");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(ownerId)}/followup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, key, text, items }),
      });
      if (res.status === 401) {
        window.location.href = "/concierge/login";
        return;
      }
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; items?: FollowupItem[] };
      if (!res.ok || !j.ok || !j.items) throw new Error();
      setItems(j.items);
      if (action === "add") setText("");
    } catch {
      setErr("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setBusy("");
    }
  };

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bahia_Banderas" });
  const by = (s: FollowupStatus) => items.filter((x) => x.status === s);
  const open = by("open");
  const waiting = by("waiting");
  const done = by("resolved").sort((a, b) => b.at.localeCompare(a.at));
  const btn = "min-h-[32px] border px-2.5 text-[12px] font-semibold disabled:opacity-50";

  const Row = ({ x }: { x: FollowupItem }) => (
    <li className="flex flex-col gap-1.5 border-b border-bt-sand py-2.5 last:border-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className={`m-0 text-[14px] leading-snug ${x.status === "resolved" ? "text-bt-charcoal-light line-through" : "font-semibold text-bt-navy"}`}>{x.text}</p>
        <p className="m-0 mt-0.5 text-[12px] text-bt-charcoal-light">
          {x.askedOn && `Pedido ${x.askedOn} · `}
          {x.source === "manual" ? "agregado a mano" : "por correo"}
          {x.until && ` · para el ${dayOf(x.until)}`}
          {x.status !== "resolved" && datePassed(x, today) && <span className="font-semibold text-bt-gold-text"> · la fecha ya pasó (no sale en el resumen)</span>}
          {x.status !== "open" && ` · ${x.status === "resolved" ? "Resuelto" : "En espera"} por ${x.by} · ${when(x.at)}`}
          {x.status === "open" && x.history && x.history.length > 1 && ` · reabierto por ${x.by} · ${when(x.at)}`}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {x.status !== "resolved" && (
          <button type="button" disabled={!!busy} onClick={() => act("resolve", x._key)} className={`${btn} border-[#1F6B3A] text-[#1F6B3A]`}>
            {busy === x._key ? "…" : "Resuelto ✓"}
          </button>
        )}
        {x.status === "open" && (
          <button type="button" disabled={!!busy} onClick={() => act("wait", x._key)} className={`${btn} border-[#8A4B12] text-[#8A4B12]`}>En espera</button>
        )}
        {x.status === "waiting" && (
          <button type="button" disabled={!!busy} onClick={() => act("open", x._key)} className={`${btn} border-bt-navy text-bt-navy`}>Volver a pendiente</button>
        )}
        {x.status !== "open" && (
          <button type="button" disabled={!!busy} onClick={() => act("undo", x._key)} className="min-h-[32px] px-1 text-[12px] font-semibold text-bt-navy underline underline-offset-4 disabled:opacity-50">Deshacer</button>
        )}
      </div>
    </li>
  );

  return (
    <div id="pendientes" className="scroll-mt-24 border border-bt-sand bg-white px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-[26px] font-medium text-bt-navy">Pendientes por correo</h2>
        <span className="text-[13px] text-bt-charcoal-light">
          {open.length} por responder · {waiting.length} en espera
        </span>
      </div>
      <p className="m-0 mt-1 text-[12.5px] text-bt-charcoal-light">
        Lo que el huésped pidió o preguntó por correo. El resumen diario agrega lo nuevo y marca como resuelto lo que se contestó por correo.
        {shared.length > 0 && ` Esta lista es la misma para ${isOwner ? "" : "esta renta y "}${shared.join(", ")} (mismo huésped, mismas fechas).`}
      </p>

      {open.length + waiting.length === 0 && <p className="m-0 mt-3 text-[14px] text-bt-charcoal-light">No hay nada pendiente por correo.</p>}
      {open.length > 0 && <ul className="m-0 mt-2 list-none p-0">{open.map((x) => <Row key={x._key} x={x} />)}</ul>}
      {waiting.length > 0 && (
        <>
          <p className="m-0 mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A4B12]">En espera</p>
          <ul className="m-0 list-none p-0">{waiting.map((x) => <Row key={x._key} x={x} />)}</ul>
        </>
      )}
      {done.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowDone((v) => !v)} className="text-[13px] font-semibold text-bt-navy underline underline-offset-4">
            {showDone ? "Ocultar resueltos" : `Ver resueltos (${done.length})`}
          </button>
          {showDone && <ul className="m-0 mt-1 list-none p-0">{done.map((x) => <Row key={x._key} x={x} />)}</ul>}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2 border-t border-bt-sand pt-3 sm:flex-row">
        <input
          className="min-h-[38px] flex-1 border border-bt-sand-dark px-3 text-[14px]"
          placeholder="Agregar un pendiente (lo que pidió por teléfono o WhatsApp…)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) act("add"); }}
        />
        <button type="button" disabled={!text.trim() || !!busy} onClick={() => act("add")} className="min-h-[38px] bg-bt-navy px-4 text-[13px] font-semibold text-white disabled:opacity-50">
          Agregar
        </button>
      </div>
      {err && <p className="m-0 mt-2 text-[13px] font-semibold text-[#8A4B12]">{err}</p>}
    </div>
  );
}
