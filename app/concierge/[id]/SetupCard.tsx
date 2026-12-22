"use client";

// Concierge panel: what this rental includes. The guest's arrival guide adapts to it
// (golf cart, which meals are prepared, cook's dish menu or the chef's own menu, Punta Mita items).
// Mexican Reserve bookings (MR-…) keep the guide closed until this is saved once.

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { StaySetup } from "@/lib/arrival";

type Props = {
  id: string;
  demo: boolean;
  initial: StaySetup;
  /** Property we don't manage (Mexican Reserve): the guide waits for this setup. */
  partner: boolean;
  /** The concierge already saved a setup for this rental. */
  saved: boolean;
  /** The guest already sent the guide. */
  submitted: boolean;
  /** "Ya está llenada con lo que se guardó para Kupuri 29 el…", or "". */
  remembered: string;
};



const label = "text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text";
const chip = (on: boolean, disabled = false) =>
  `min-h-[40px] border px-3.5 text-[13px] font-semibold ${on ? "border-bt-navy bg-bt-navy text-white" : "border-bt-sand-dark bg-white text-bt-navy"} ${disabled ? "opacity-40" : ""}`;

function Choice<T extends string>({ value, options, onChange, disabled }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.v} type="button" disabled={disabled} aria-pressed={value === o.v} className={chip(value === o.v, disabled)} onClick={() => onChange(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function setupSummary(s: StaySetup): string {
  const meals = (["breakfast", "lunch", "dinner"] as const).filter((m) => s[m]).map((m) => ({ breakfast: "desayuno", lunch: "comida", dinner: "cena" })[m]);
  const parts = [
    s.puntaMita ? "Punta Mita" : "Fuera de Punta Mita",
    s.puntaMita ? (s.carts4 + s.carts6 === 0 ? "sin carrito" : [s.carts6 ? `${s.carts6} carrito${s.carts6 > 1 ? "s" : ""} de 6` : "", s.carts4 ? `${s.carts4} carrito${s.carts4 > 1 ? "s" : ""} de 4` : ""].filter(Boolean).join(" + ")) : "",
    s.kitchen === "none" ? "sin cocinero" : `${s.kitchen === "chef" ? "chef profesional" : "cocinero(a)"}: ${meals.length ? meals.join(", ") : "ninguna comida incluida"}`,
    s.kitchen !== "none" && s.extraMeals ? "comidas extra con costo" : "",
    s.address ? `📍 ${s.address}` : "",
    s.emergencyPhone ? `Emergencias: ${[s.emergencyName, s.emergencyPhone].filter(Boolean).join(" ")}` : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

export default function SetupCard(p: Props) {
  const [s, setS] = useState<StaySetup>(p.initial);
  const [price, setPrice] = useState(p.initial.extraMealsMxn != null ? String(p.initial.extraMealsMxn) : "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error" | "bad-url" | "need-address" | "bad-maps">("idle");
  const [open, setOpen] = useState(p.partner && !p.saved);
  const router = useRouter();
  const set = (c: Partial<StaySetup>) => {
    setS((x) => ({ ...x, ...c }));
    setState("idle");
  };
  const noKitchen = s.kitchen === "none";

  const save = async () => {
    if (s.menuUrl.trim() && !/^https:\/\//i.test(s.menuUrl.trim())) return setState("bad-url");
    if (s.mapsUrl.trim() && !/^https:\/\//i.test(s.mapsUrl.trim())) return setState("bad-maps");
    if (p.partner && (!s.address.trim() || !s.mapsUrl.trim())) return setState("need-address");
    if (p.submitted && !window.confirm("El huésped ya envió su guía. Si cambias lo incluido, revisa con él las comidas o carritos que ya pidió. ¿Guardar?")) return;
    setState("saving");
    const n = parseFloat(price.replace(/[^0-9.]/g, ""));
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/setup`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...s, menuUrl: s.menuUrl.trim(), address: s.address.trim(), mapsUrl: s.mapsUrl.trim(), emergencyName: (s.emergencyName || "").trim(), emergencyPhone: (s.emergencyPhone || "").trim(), extraMealsMxn: Number.isFinite(n) && n > 0 ? n : null }),
      });
      if (res.status === 401) {
        window.location.href = "/concierge/login";
        return;
      }
      if (!res.ok) throw new Error();
      setState("saved");
      setOpen(false);
      router.refresh();
    } catch {
      setState("error");
    }
  };

  const waiting = p.partner && !p.saved;

  return (
    <section className={`border bg-white px-5 py-4 ${waiting ? "border-bt-gold" : "border-bt-sand"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className={label}>Incluido en la renta</span>
          {waiting ? (
            <span className="text-[14px] font-semibold text-[#8A4B12]">
              La guía de llegada de este huésped está cerrada hasta que elijas y guardes lo que incluye la renta.
            </span>
          ) : (
            <span className="text-[14px]">{setupSummary(p.initial)}</span>
          )}
          {p.remembered && <span className="text-[13px] font-semibold text-bt-navy">{p.remembered}</span>}
          {!p.partner && !p.saved && (
            <span className="text-[12.5px] text-bt-charcoal-light">Villa administrada: estándar de Beyond Traveling. Cámbialo solo si esta renta es distinta.</span>
          )}
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="min-h-[40px] border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy">
            Cambiar
          </button>
        )}
      </div>

      {open && (
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className={label}>Ubicación</span>
            <Choice value={s.puntaMita ? "in" : "out"} options={[{ v: "in", l: "Dentro de Punta Mita" }, { v: "out", l: "Fuera de Punta Mita" }]} onChange={(v) => set({ puntaMita: v === "in" })} />
            <span className="text-[12.5px] text-bt-charcoal-light">Fuera de Punta Mita la guía no muestra tarjetas de acceso del Club ni carritos de golf.</span>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Carritos de golf incluidos</span>
            <div className={`flex flex-wrap gap-3 ${!s.puntaMita ? "opacity-40" : ""}`}>
              {(["carts6", "carts4"] as const).map((k) => (
                <div key={k} className="flex items-center gap-2 border border-bt-sand-dark bg-white px-3 py-1.5">
                  <span className="min-w-[96px] text-[13px] font-semibold text-bt-navy">{k === "carts6" ? "6 pasajeros" : "4 pasajeros"}</span>
                  <button type="button" disabled={!s.puntaMita || s[k] === 0} aria-label="Menos" className="h-[32px] w-[32px] rounded-full border border-bt-sand-dark text-[18px] leading-none text-bt-navy disabled:opacity-40" onClick={() => set({ [k]: Math.max(0, s[k] - 1) } as Partial<StaySetup>)}>−</button>
                  <span className="w-[20px] text-center text-[15px] font-semibold">{s[k]}</span>
                  <button type="button" disabled={!s.puntaMita || s[k] >= 6} aria-label="Más" className="h-[32px] w-[32px] rounded-full border border-bt-sand-dark text-[18px] leading-none text-bt-navy disabled:opacity-40" onClick={() => set({ [k]: Math.min(6, s[k] + 1) } as Partial<StaySetup>)}>+</button>
                </div>
              ))}
            </div>
            <span className="text-[12.5px] text-bt-charcoal-light">Deja ambos en 0 si la renta no incluye carrito. Los adicionales se sugieren según el tamaño del grupo y lo incluido.</span>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Quién prepara las comidas</span>
            <Choice
              value={s.kitchen}
              options={[{ v: "cook", l: "Cocinero(a) de la villa" }, { v: "chef", l: "Chef profesional" }, { v: "none", l: "Nadie" }]}
              onChange={(v) => set({ kitchen: v })}
            />
            <span className="text-[12.5px] text-bt-charcoal-light">
              {s.kitchen === "cook"
                ? "El huésped elige platillos de nuestro menú."
                : s.kitchen === "chef"
                  ? "Sin menú fijo: el huésped cuenta qué le gusta y el chef propone el menú."
                  : "La guía no muestra planeación de comidas (solo despensa y alergias)."}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Comidas incluidas</span>
            <div className="flex flex-wrap gap-2">
              {(["breakfast", "lunch", "dinner"] as const).map((m) => (
                <button key={m} type="button" disabled={noKitchen} aria-pressed={s[m]} className={chip(s[m] && !noKitchen, noKitchen)} onClick={() => set({ [m]: !s[m] } as Partial<StaySetup>)}>
                  {s[m] && !noKitchen ? "✓ " : ""}{{ breakfast: "Desayuno", lunch: "Comida", dinner: "Cena" }[m]}
                </button>
              ))}
            </div>
            <span className="text-[12.5px] text-bt-charcoal-light">Solo la preparación. La despensa se cobra aparte.</span>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Comida o cena adicional con costo</span>
            <label className={`flex items-center gap-2 text-[14px] ${noKitchen || (s.lunch && s.dinner) ? "opacity-40" : ""}`}>
              <input type="checkbox" className="h-[18px] w-[18px] accent-[#1E3A5F]" disabled={noKitchen || (s.lunch && s.dinner)} checked={s.extraMeals} onChange={(e) => set({ extraMeals: e.target.checked })} />
              Ofrecerla en la guía
            </label>
            {s.extraMeals && !noKitchen && !(s.lunch && s.dinner) && (
              <label className="flex flex-wrap items-center gap-2 text-[13px]">
                Precio por servicio (MXN)
                <input
                  className="min-h-[40px] w-[130px] border border-bt-sand-dark px-3 text-[14px]"
                  inputMode="decimal"
                  value={price}
                  placeholder="Por cotizar"
                  onChange={(e) => { setPrice(e.target.value); setState("idle"); }}
                />
                <span className="text-[12.5px] text-bt-charcoal-light">Vacío = el huésped ve “precio por confirmar”.</span>
              </label>
            )}
          </div>

          <div className="flex flex-col gap-2 md:col-span-2">
            <span className={label}>Ubicación para el huésped{p.partner ? " (obligatoria)" : " (opcional)"}</span>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                className="min-h-[40px] border border-bt-sand-dark px-3 text-[14px]"
                value={s.address}
                placeholder="Dirección, ej. Kupuri 29, Kupuri, 63734 Punta Mita, Nay."
                onChange={(e) => set({ address: e.target.value })}
              />
              <input
                className="min-h-[40px] border border-bt-sand-dark px-3 text-[14px]"
                value={s.mapsUrl}
                placeholder="Link de Google Maps (https://maps.app.goo.gl/…)"
                onChange={(e) => set({ mapsUrl: e.target.value })}
              />
            </div>
            <span className="text-[12.5px] text-bt-charcoal-light">
              Va en el correo de llegada que recibe el huésped 2 días antes. Para el link: en Google Maps busca la villa → Compartir → Copiar vínculo. Se guarda para las siguientes rentas de esta propiedad.
              {!p.partner && " En las villas administradas no hace falta: ya tienen su dirección."}
            </span>
          </div>

          {p.partner && (
            <div className="flex flex-col gap-2 md:col-span-2">
              <span className={label}>Contacto de emergencia de la propiedad (opcional)</span>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="min-h-[40px] border border-bt-sand-dark px-3 text-[14px]"
                  value={s.emergencyName || ""}
                  aria-label="Nombre del contacto de emergencia"
                  maxLength={80}
                  placeholder="Nombre, ej. Luis (mantenimiento)"
                  onChange={(e) => set({ emergencyName: e.target.value })}
                />
                <input
                  className="min-h-[40px] border border-bt-sand-dark px-3 text-[14px]"
                  type="tel"
                  value={s.emergencyPhone || ""}
                  aria-label="Teléfono del contacto de emergencia"
                  maxLength={30}
                  placeholder="Teléfono, ej. +52 322 000 0000"
                  onChange={(e) => set({ emergencyPhone: e.target.value })}
                />
              </div>
              <span className="text-[12.5px] text-bt-charcoal-light">
                {(s.emergencyName || "").trim() && !(s.emergencyPhone || "").trim()
                  ? "Falta el teléfono: sin él, el contacto no sale en el itinerario."
                  : "Para emergencias reales después de las 8:00 pm (fuga de agua, corte de luz). Sale en las notas de la casa del itinerario y se guarda para las siguientes rentas de esta propiedad. Si lo dejas vacío, esa nota no aparece."}
              </span>
            </div>
          )}

          {s.kitchen === "chef" && (
            <div className="flex flex-col gap-2">
              <span className={label}>Menú del chef (opcional)</span>
              <input
                className="min-h-[40px] border border-bt-sand-dark px-3 text-[14px]"
                value={s.menuUrl}
                placeholder="https://… (PDF o página del menú)"
                onChange={(e) => set({ menuUrl: e.target.value })}
              />
              <span className="text-[12.5px] text-bt-charcoal-light">El huésped verá un botón “Ver el menú del chef”.</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <button type="button" onClick={save} disabled={state === "saving" || p.demo} className="min-h-[44px] bg-bt-navy px-5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white disabled:opacity-60">
              {state === "saving" ? "Guardando…" : waiting ? "Guardar y abrir la guía" : "Guardar"}
            </button>
            {!waiting && (
              <button type="button" onClick={() => { setS(p.initial); setOpen(false); setState("idle"); }} className="text-[13px] font-semibold text-bt-charcoal-light underline underline-offset-4">
                Cancelar
              </button>
            )}
            {p.demo && (
              <a
                href={`/arrival/demo?setup=${encodeURIComponent(JSON.stringify({ ...s, menuUrl: s.menuUrl.trim(), extraMealsMxn: (() => { const n = parseFloat(price.replace(/[^0-9.]/g, "")); return Number.isFinite(n) && n > 0 ? n : null; })() }))}`}
                target="_blank"
                rel="noopener"
                className="flex min-h-[44px] items-center border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy no-underline"
              >
                Ver la guía con estas opciones ↗
              </a>
            )}
            <span className="text-[13px] text-bt-charcoal-light" aria-live="polite">
              {p.demo ? "Vista de prueba: no se guarda" : state === "error" ? "No se pudo guardar. Revisa tu conexión." : state === "bad-url" ? "El enlace del menú debe empezar con https://" : state === "bad-maps" ? "El link de Google Maps debe empezar con https://" : state === "need-address" ? "Falta la dirección y el link de Google Maps de la propiedad." : ""}
            </span>
          </div>
        </div>
      )}
      {state === "saved" && !open && <p className="mt-2 text-[13px] text-[#1F6B3A]">Guardado ✓ La guía del huésped ya refleja estos cambios.</p>}
    </section>
  );
}
