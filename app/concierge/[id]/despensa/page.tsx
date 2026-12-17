import React from "react";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/conciergeAuth";
import { fmtDate } from "@/lib/arrival";
import type { GroceryLine } from "@/lib/groceryList";
import PanelTop from "../../PanelTop";
import PrintButton from "../cuenta/PrintButton";
import { loadOne } from "../../data";

export const dynamic = "force-dynamic";

/** Saved PDF: "Lista de despensa - Guest name". */
export async function generateMetadata({ params }: { params: { id: string } }) {
  if (!getSession()) return { title: { absolute: "Lista de despensa" } };
  const r = await loadOne(decodeURIComponent(params.id)).catch(() => null);
  const name = (r?.answers?.main?.name || r?.guestName || "").trim();
  return { title: { absolute: name ? `Lista de despensa - ${name}` : "Lista de despensa" } };
}

const qtyText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The guest's grocery list, in Spanish, ready to print or save as PDF for whoever does the shopping. */
export default async function GroceryListPage({ params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) redirect("/concierge/login");
  const id = decodeURIComponent(params.id);
  const r = await loadOne(id);
  if (!r) notFound();

  const guest = r.answers?.main.name || r.guestName;
  const g = r.grocery;
  const groups: { cat: string; items: GroceryLine[] }[] = [];
  for (const i of g?.list.items || []) {
    const cat = i.catEs || i.cat || "Otros";
    const last = groups[groups.length - 1];
    if (last && last.cat === cat) last.items.push(i);
    else groups.push({ cat, items: [i] });
  }

  // Split the categories into 3 columns of about the same length (each category: title + its items)
  const cols: (typeof groups)[] = [[], [], []];
  {
    const size = (x: (typeof groups)[number]) => x.items.length + 1.5;
    const total = groups.reduce((n, x) => n + size(x), 0);
    let c = 0, used = 0;
    for (const grp of groups) {
      if (c < 2 && used > 0 && used + size(grp) / 2 > (total / 3) * (c + 1)) c++;
      cols[c].push(grp);
      used += size(grp);
    }
  }
  const cap = (x: string) => x.replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom|ene|feb|abr|may|jun|jul|ago|sept?|oct|nov|dic)(?=[^a-záéíóúñ]|$)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));

  return (
    <>
      <PanelTop email={session.email} back={{ href: `/concierge/${encodeURIComponent(id)}`, label: "Volver a la renta" }} />
      <div className="mx-auto max-w-[860px] px-5 pb-16 pt-8 print:max-w-none print:p-0">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="m-0 text-[14px] text-bt-charcoal-light">Usa “Imprimir” y elige “Guardar como PDF” para compartirla.</p>
          {g && <PrintButton label="Imprimir / PDF" />}
        </div>

        <div className="border border-bt-sand bg-white text-[12px] leading-snug [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:border-0">
          {/* Header: one compact band */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-bt-navy px-5 py-3 text-white">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/email/bt-sig-logo.png" alt="Beyond Traveling" className="h-[34px] w-auto" />
              <div className="border-l border-white/25 pl-4">
                <p className="m-0 font-serif text-[19px] leading-tight">Lista de despensa</p>
                <p className="m-0 text-[9.5px] font-semibold tracking-[0.2em] text-bt-gold-light">CONCIERGE</p>
              </div>
            </div>
            <p className="m-0 text-right text-[11px] leading-snug text-bt-mist">
              Llegada: {cap(fmtDate(r.checkIn, true, true))}
              {g && (
                <>
                  <br />
                  Recibida {cap(fmtDate(g.sentAt.slice(0, 10), true))}
                  {g.times > 1 ? ` · versión ${g.times}` : ""}
                </>
              )}
            </p>
          </div>

          {/* Guest, villa, party and allergies in two short lines */}
          <div className="border-b border-bt-sand px-5 py-2">
            <p className="m-0">
              <span className="font-serif text-[16px] text-bt-navy">{guest}</span>
              <span className="text-bt-charcoal-light"> · {r.villa}</span>
              {g?.list.party && <span className="text-bt-charcoal-light"> · {g.list.party}</span>}
              {g && <span className="text-bt-charcoal-light"> · {g.list.items.length} artículos</span>}
            </p>
            {g?.list.allergies && <p className="m-0 text-[11px] font-semibold text-[#8A4B12]">⚠ Alergias / dieta: {g.list.allergies}</p>}
          </div>

          {!g ? (
            <p className="px-5 py-8 text-[14px] text-bt-charcoal-light">El huésped todavía no envía su lista de despensa.</p>
          ) : (
            <div className="px-5 py-3">
              {/* Categories in 3 columns, in order, top to bottom; a category never splits.
                  (A grid, not CSS columns: browsers print CSS columns as a single column.) */}
              <div className="grid grid-cols-1 items-start gap-x-6 sm:grid-cols-3 print:grid-cols-3">
                {cols.map((col, c) => (
                <div key={c}>
                {col.map((grp) => (
                  <div key={grp.cat} className="mb-2.5 break-inside-avoid">
                    <p className="m-0 border-b border-bt-navy/70 pb-0.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-bt-gold-text">{grp.cat}</p>
                    {grp.items.map((i, n) => (
                      <div key={`${i.id}-${n}`} className="grid grid-cols-[11px_auto_1fr] items-start gap-x-1.5 border-b border-bt-sand/70 py-[2px] text-[11px] last:border-0">
                        <span className="mt-[2px] inline-block h-[10px] w-[10px] border border-bt-charcoal-light" aria-hidden="true" />
                        <span className="whitespace-nowrap tabular-nums font-semibold text-bt-navy">{qtyText(i.qty)} {i.unitEs || i.unit}</span>
                        <span>
                          {i.nameEs || i.name}
                          {i.name && i.name !== i.nameEs && <span className="text-bt-charcoal-light"> ({i.name})</span>}
                          {i.note && <span className="block text-[10px] italic text-bt-charcoal-light">{i.note}</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
                </div>
                ))}
              </div>

              {g.list.requests && (
                <div className="mt-1 break-inside-avoid border-t border-bt-sand pt-2">
                  <p className="m-0 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-bt-gold-text">Otras solicitudes</p>
                  <p className="m-0 whitespace-pre-wrap text-[11px]">{g.list.requests}</p>
                </div>
              )}
            </div>
          )}
          <p className="m-0 border-t border-bt-sand px-5 py-2 text-center text-[10px] text-bt-charcoal-light">
            Beyond Traveling Concierge · Punta Mita, Nayarit · concierge@beyondtravelingmx.com
          </p>
        </div>
      </div>
    </>
  );
}
