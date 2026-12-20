"use client";
// "Marcar como resuelto": the guest's emails up to now are handled (they leave "Por responder" in the
// daily summary). Shows who did it last and when. Used in the panel (Contacto) and on /concierge/<id>/resuelto.
import React, { useState } from "react";

export type Resolved = { at: string; by: string } | null;

/** "Dom 20 Dic · 2:10 pm" (Punta Mita time; days and months capitalized) */
export const resolvedWhen = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("es-MX", { timeZone: "America/Bahia_Banderas", weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(/,/g, "");
  const time = d.toLocaleTimeString("en-US", { timeZone: "America/Bahia_Banderas", hour: "numeric", minute: "2-digit" }).toLowerCase();
  return `${day.replace(/(^|\s)([a-záéíóú])/g, (_m, s: string, c: string) => s + c.toUpperCase()).replace(/ De /g, " de ")} · ${time}`;
};

export default function ResolveButton({ id, last, big = false }: { id: string; last: Resolved; demo?: boolean; big?: boolean }) {
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const [done, setDone] = useState<Resolved>(null);
  const shown = done || last;
  const resolve = async () => {
    if (!big && !window.confirm("¿Marcar como resueltos todos los correos de este huésped hasta ahora? Saldrán de \"Por responder\" en el resumen diario.")) return;
    setState("saving");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(id)}/resolve`, { method: "POST" });
      if (res.status === 401) {
        window.location.href = "/concierge/login";
        return;
      }
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; item?: { at: string; by: string } };
      if (!res.ok || !j.ok || !j.item) throw new Error();
      setDone({ at: j.item.at, by: j.item.by });
      setState("idle");
    } catch {
      setState("error");
    }
  };
  return (
    <div className="flex flex-col items-start gap-1">
      {done ? (
        <span className={`rounded-full bg-[#DDEEDF] px-2.5 py-1 font-semibold text-[#1F6B3A] ${big ? "text-[15px]" : "text-[12px]"}`}>Resuelto ✓ · {done.by} · {resolvedWhen(done.at)}</span>
      ) : (
        <button
          type="button"
          onClick={resolve}
          disabled={state === "saving"}
          className={`border border-bt-navy font-semibold text-bt-navy disabled:opacity-60 ${big ? "min-h-[48px] bg-bt-navy px-6 text-[15px] text-white" : "min-h-[34px] px-3 text-[12.5px]"}`}
        >
          {state === "saving" ? "Guardando…" : state === "error" ? "No se pudo guardar · reintentar" : "Marcar correos como resueltos ✓"}
        </button>
      )}
      {!done && shown && <span className="text-[12px] text-bt-charcoal-light">Último: {shown.by} · {resolvedWhen(shown.at)}</span>}
    </div>
  );
}
