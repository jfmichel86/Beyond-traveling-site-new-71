import React from "react";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/conciergeAuth";
import { fmtDate } from "@/lib/arrival";
import PanelTop from "../../PanelTop";
import { loadOne, isDemo } from "../../data";
import ResolveButton from "../ResolveButton";

export const dynamic = "force-dynamic";

// Days and months always capitalized (Sáb 19 de Dic)
const cap = (x: string) => x.replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom|ene|feb|abr|may|jun|jul|ago|sept?|oct|nov|dic)(?=[^a-záéíóúñ]|$)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));
export const metadata = { title: { absolute: "Marcar como resuelto" }, robots: { index: false, follow: false } };

/** From the daily "Resumen de huéspedes": confirm that this guest's emails up to now are handled. */
export default async function ResolvePage({ params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) redirect("/concierge/login");
  const id = decodeURIComponent(params.id);
  const r = await loadOne(id);
  if (!r) notFound();
  const guest = r.answers?.main.name || r.guestName;
  const history = r.followupResolved || [];
  const last = history[history.length - 1];
  return (
    <>
      <PanelTop email={session.email} back={{ href: `/concierge/${encodeURIComponent(id)}`, label: "Abrir la renta" }} />
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-10">
        <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text">Resumen de huéspedes</p>
        <h1 className="mt-2 font-serif text-[32px] font-light leading-tight text-bt-navy">{guest}</h1>
        <p className="mt-1 text-[14px] text-bt-charcoal-light">{r.villa} · {cap(fmtDate(r.checkIn, true))} → {cap(fmtDate(r.checkOut, true, true))}</p>
        <p className="mt-6 text-[15px] leading-relaxed text-bt-charcoal">
          Marca como resueltos todos los correos de este huésped <b>hasta ahora</b>. Desde mañana salen de &quot;Por responder&quot; en el resumen diario, y queda registrado quién lo hizo.
          Si el huésped vuelve a escribir, lo nuevo sí aparece.
        </p>
        <div className="mt-6">
          <ResolveButton id={r.id} last={last ? { at: last.at, by: last.by } : null} demo={isDemo()} big />
        </div>
        {history.length > 1 && (
          <div className="mt-8">
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-bt-charcoal-light">Historial</p>
            <ul className="mt-2 space-y-1 text-[13.5px] text-bt-charcoal">
              {history.slice().reverse().map((h) => (
                <li key={h._key}>{h.by} · {new Date(h.at).toLocaleString("es-MX", { timeZone: "America/Bahia_Banderas", dateStyle: "medium", timeStyle: "short" })}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
