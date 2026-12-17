"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { isEsPath } from "@/lib/locale";
import { fmtDate } from "@/lib/arrival";
import { WIRE_DETAILS, CARD_FEE_PCT } from "@/lib/payments";
import { MexicanReserveBand } from "../ArrivalForm";
import "@/app/properties/villa.css";
import "../arrival.css";

export type DepositView = {
  code: string;
  villa: string;
  checkIn: string;
  checkOut: string;
  guest: string;
  partner: boolean;
  highDemand: string;
  highDemandEs: string;
  links: string[];
  acceptedAt: string;
  items: {
    key: string;
    name: string;
    nameEn: string;
    when: string;
    whenEn: string;
    detail: string;
    detailEn: string;
    price: number;
    deposit: number;
    status: "requested" | "accepted" | "paid";
    cancelUntil: string;
  }[];
};

const money = (n: number) => `MXN ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
/** "sáb 19 dic" → "Sáb 19 Dic" */
const capDate = (x: string) => x.replace(/(^|[^a-záéíóúñ])([a-záéíóúñ]{3,})(?=[^a-záéíóúñ]|$)/gi, (m, p: string, w: string) => (/^(de|y|a|las|pm|am)$/i.test(w) ? m : p + w.charAt(0).toUpperCase() + w.slice(1)));
const WA = "523316029391";

export default function DepositPage({ view: v }: { view: DepositView }) {
  const es = isEsPath(usePathname() || "/");
  const t = (en: string, esText: string) => (es ? esText : en);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [state, setState] = useState<"" | "sending" | "error">("");
  const [accepted, setAccepted] = useState(!!v.acceptedAt && v.items.every((x) => x.status !== "requested"));

  const open = v.items.filter((x) => x.status !== "paid");
  const paid = v.items.filter((x) => x.status === "paid");
  const total = open.reduce((n, x) => n + x.deposit, 0);

  const accept = async () => {
    if (!agree || !name.trim()) return;
    setState("sending");
    try {
      const res = await fetch(`/api/arrival/${encodeURIComponent(v.code)}/deposit-accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), lang: es ? "es" : "en" }),
      });
      if (!res.ok) throw new Error();
      setAccepted(true);
      setState("");
      setTimeout(() => document.getElementById("pay")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch {
      setState("error");
    }
  };

  return (
    <div className="mr-villa gro-details arr-wrap">
      {v.partner && <MexicanReserveBand es={es} full />}
      <p className="arr-eyebrow">{v.villa}</p>
      <h1 className="arr-h1">{t("Confirm your services", "Confirma tus servicios")}</h1>
      <p className="arr-p">
        {capDate(fmtDate(v.checkIn, es, true))} → {capDate(fmtDate(v.checkOut, es, true))}
      </p>

      {v.items.length === 0 ? (
        <p className="arr-p">{t("There's nothing to confirm right now. Your concierge will let you know.", "Por ahora no hay nada que confirmar. Tu concierge te avisará.")}</p>
      ) : (
        <>
          <p className="arr-p">
            {t(
              `To book these services with our suppliers, we ask for a ${50}% deposit. The rest is charged at check-out with your other services.`,
              `Para reservar estos servicios con nuestros proveedores, pedimos un depósito del 50%. El resto se cobra en el check-out con tus demás servicios.`
            )}
          </p>

          <div className="arr-card">
            {v.items.map((x) => (
              <div key={x.key} className="arr-dep-row">
                <div className="min-w-0">
                  <p className="arr-card-title" style={{ marginBottom: 2 }}>{es ? x.name : x.nameEn}</p>
                  <p className="arr-hint" style={{ margin: 0 }}>{capDate(es ? x.when : x.whenEn)}</p>
                  <p className="arr-hint" style={{ margin: 0 }}>
                    {t("Free cancellation until", "Cancelación sin cargo hasta el")} {capDate(fmtDate(x.cancelUntil, es))}
                  </p>
                </div>
                <div className="arr-dep-amt">
                  <span className="arr-dep-dep">{money(x.deposit)}</span>
                  <span className="arr-hint" style={{ margin: 0 }}>{t("of", "de")} {money(x.price)}</span>
                  {x.status === "paid" && <span className="arr-dep-paid">✓ {t("Paid", "Pagado")}</span>}
                </div>
              </div>
            ))}
            {open.length > 0 && (
              <div className="arr-dep-total">
                <span>{t("Deposit to pay", "Depósito por pagar")}</span>
                <b>{money(total)}</b>
              </div>
            )}
          </div>

          <h2 className="arr-h2">{t("Cancellation policy", "Política de cancelación")}</h2>
          <p className="arr-p">
            {v.highDemand
              ? t(
                  `Your stay is in a high-demand week (${v.highDemand}): suppliers turn other guests away to hold your booking. Changes and cancellations are free until 5 days before each service. After that, or if you don't show up, the deposit is kept.`,
                  `Tu estancia es en semana de alta demanda (${v.highDemandEs}): los proveedores rechazan a otros clientes para apartar tu reservación. Los cambios y cancelaciones son sin cargo hasta 5 días antes de cada servicio. Después, o si no te presentas, se retiene el depósito.`
                )
              : t(
                  "Changes and cancellations are free until 48 hours before each service (the date shown above). After that, or if you don't show up, the deposit is kept.",
                  "Los cambios y cancelaciones son sin cargo hasta 48 horas antes de cada servicio (la fecha indicada arriba). Después, o si no te presentas, se retiene el depósito."
                )}
          </p>

          {open.length === 0 ? (
            <p className="arr-note">{t("Your deposit is received and your services are booked. Thank you!", "Recibimos tu depósito y tus servicios están reservados. ¡Gracias!")}</p>
          ) : !accepted ? (
            <div className="arr-card">
              <label className="arr-toggle">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>
                  {t(
                    "I accept the cancellation policy: if I cancel or change a service after its free-cancellation date, or don't show up, the deposit is kept.",
                    "Acepto la política de cancelación: si cancelo o cambio un servicio después de su fecha sin cargo, o no me presento, se retiene el depósito."
                  )}
                </span>
              </label>
              <div className="iq-field mt-3">
                <span className="iq-label">{t("Your full name", "Tu nombre completo")}</span>
                <input className="iq-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>
              {state === "error" && <p className="arr-warn">{t("We couldn't save it. Please try again.", "No se pudo guardar. Intenta de nuevo.")}</p>}
              <button type="button" className="arr-primary" disabled={!agree || !name.trim() || state === "sending"} onClick={accept}>
                {state === "sending" ? t("Saving…", "Guardando…") : t("Accept and continue to payment", "Aceptar y continuar al pago")}
              </button>
            </div>
          ) : (
            <div id="pay">
              <h2 className="arr-h2">{t("Pay your deposit", "Paga tu depósito")}</h2>
              <p className="arr-p">
                {t(`Deposit: ${money(total)}. Choose one option:`, `Depósito: ${money(total)}. Elige una opción:`)}
              </p>
              {v.links.length > 0 && (
                <div className="arr-card">
                  <p className="arr-card-title">{t(`Option 1 · Card (secure link, +${CARD_FEE_PCT}% processing fee)`, `Opción 1 · Tarjeta (enlace seguro, +${CARD_FEE_PCT}% de comisión)`)}</p>
                  {v.links.map((u, i) => (
                    <a key={u} className="arr-primary arr-btn-link mt-2" href={u} target="_blank" rel="noopener noreferrer">
                      {t("Pay with card", "Pagar con tarjeta")}{v.links.length > 1 ? ` · ${i + 1} ${t("of", "de")} ${v.links.length}` : ""}
                    </a>
                  ))}
                </div>
              )}
              <div className="arr-card">
                <p className="arr-card-title">{v.links.length ? t("Option 2 · Wire transfer", "Opción 2 · Transferencia") : t("Wire transfer", "Transferencia")}</p>
                <dl className="arr-dep-wire">
                  {WIRE_DETAILS.map(([en, esL, val]) => (
                    <React.Fragment key={en}>
                      <dt>{t(en, esL)}</dt>
                      <dd>{val}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                <p className="arr-hint">
                  {t("After the transfer, please send the receipt to your concierge by ", "Después de transferir, mándale el comprobante a tu concierge por ")}
                  <a className="underline underline-offset-2" href={`https://wa.me/${WA}`} target="_blank" rel="noopener">WhatsApp</a>
                  {t(" or to concierge@beyondtravelingmx.com.", " o a concierge@beyondtravelingmx.com.")}
                </p>
              </div>
              <p className="arr-hint">{t("Your services are booked as soon as we receive the deposit.", "Tus servicios quedan reservados en cuanto recibamos el depósito.")}</p>
            </div>
          )}
          {paid.length > 0 && open.length > 0 && <p className="arr-hint">{t("Items marked ✓ are already paid.", "Lo marcado con ✓ ya está pagado.")}</p>}
        </>
      )}
    </div>
  );
}
