"use client";

import FollowupCard from "./FollowupCard";
import type { FollowupItem } from "@/lib/followup";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  isOff,
  includedInRent,
  needsDeposit,
  depositOf,
  DEPOSIT_LABEL,
  newManualService,
  asksBooking,
  setBooking,
  clearBooking,
  serviceTotals,
  type ConciergeService,
} from "@/lib/conciergeServices";
import type { GuideState } from "../data";
import { RESTAURANT_MEAL, type StaySetup } from "@/lib/arrival";
import SetupCard from "./SetupCard";
import GuideOpenCard, { type GuideOpenProps } from "./GuideOpenCard";
import StatusSelect from "../StatusSelect";
import BookingPicker, { BookingCell } from "../BookingPicker";

const GUIDE_STYLE: Record<string, string> = {
  received: "bg-[#DDEEDF] text-[#1F6B3A]",
  incomplete: "bg-[#F6E0CF] text-[#8A4B12]",
  "not-started": "bg-bt-sand text-[#4A4E55]",
};

const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const costText = (c: number | null) => (c == null ? "" : c.toLocaleString("en-US", { maximumFractionDigits: 2 }));

type Props = {
  demo: boolean;
  /** Deposits (50%) to book services with suppliers: payment link(s), and when the guest accepted the policy. */
  deposit: { links: string; accepted: string; canEmail: boolean; guestLink: string };
  id: string;
  bookingId: string;
  guest: string;
  villa: string;
  checkIn: string;
  checkOut: string;
  dates: string;
  contact: string[];
  arrival: string;
  guide: GuideState;
  reminders: { at: string; by: string }[];
  canRemind: boolean;
  /** Closed guide (5 days before arrival): open some sections for the guest. Null while it isn't closed. */
  guideOpen: Omit<GuideOpenProps, "id" | "demo"> | null;
  summary: string;
  /** Last "Marcar correos como resueltos" (who and when), or null. */
  resolved: { at: string; by: string } | null;
  /** The guest's pending emails, kept on the first rental of their stay group (ownerId); the other villas of the group. */
  followup: { ownerId: string; items: FollowupItem[]; shared: string[] };
  /** Concierge mode: the guide opened for the concierge to change it on the guest's behalf; last change by the concierge. */
  guideEdit: { link: string; last: string };
  /** The guest's grocery list: received (label) or pending (deadline, reminders). */
  grocery: {
    received: string;
    items: number;
    deadline: string;
    overdue: boolean;
    reminders: number;
    lastReminder: string;
    canRemind: boolean;
    /** "Llegó tarde: aplica tarifa de MXN 1,400", or "". */
    lateFee: string;
    /** Other families of the group who send their own list (billed to this guest). */
    families: { key: string; name: string; contact: string; received: string; items: number; reminders: string; link: string; canRemind: boolean }[];
  };
  initial: { services: ConciergeService[]; generalNotes: string; addVat: boolean };
  /** Services were just built from the guest's answers and aren't saved yet. */
  unsaved: boolean;
  /** What the rental includes (the guest's guide adapts to it). */
  setup: { initial: StaySetup; partner: boolean; saved: boolean; submitted: boolean; remembered: string };
  /** Archived: hidden from the lists. Text like "Archivada el 25 nov por ana@…", or "" when active. */
  archived: string;
  /** The guide has answers, a draft, a grocery list or services that "Reiniciar guía" would erase. */
  canReset: boolean;
};

export default function ReservationPanel(p: Props) {
  const [services, setServices] = useState<ConciergeService[]>(p.initial.services);
  const [costs, setCosts] = useState<Record<string, string>>(() => Object.fromEntries(p.initial.services.map((s) => [s._key, costText(s.cost)])));
  const [notes, setNotes] = useState(p.initial.generalNotes);
  const [addVat, setAddVat] = useState(p.initial.addVat);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [remind, setRemind] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [grRemind, setGrRemind] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [archiving, setArchiving] = useState<"idle" | "working" | "error">("idle");
  const [resetting, setResetting] = useState<"idle" | "working" | "error">("idle");
  const router = useRouter();
  const first = useRef(true);

  // Autosave, a moment after the last change
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSave("saving");
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ services, generalNotes: notes, addVat }),
        });
        if (res.status === 401) {
          window.location.href = "/concierge/login";
          return;
        }
        setSave(res.ok ? "saved" : "error");
      } catch {
        setSave("error");
      }
    }, 800);
    return () => clearTimeout(t);
  }, [services, notes, addVat, p.id]);

  // Saved the very first time the panel opens with services built from the guest's answers
  useEffect(() => {
    if (!p.demo && p.unsaved) setServices((s) => [...s]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Long series (transfers, breakfasts, dinner reservations): one compact row that opens to the list
  type Group = { id: string; title: string; test: (s: ConciergeService) => boolean; one: string; many: string; sub: string; open: string; close: string; cost: boolean; label?: (s: ConciergeService) => string; menu?: boolean };
  const GROUPS: Group[] = [
    {
      id: "transfers", title: "Traslados", test: (x) => /^(arr|dep)-/.test(x.key), one: "traslado", many: "traslados", sub: "",
      open: "Ver cada traslado", close: "Ocultar los traslados", cost: true,
      label: (x) => (x.key.startsWith("arr-") ? "Llegada" : "Salida"),
    },
    {
      id: "breakfasts", title: "Desayunos en la villa", test: (x) => x.key.startsWith("breakfast-"), one: "mañana", many: "mañanas",
      sub: "incluidos en la renta · siempre con fruta, jugo, café, granola y yogurt", open: "Ver el menú de cada día", close: "Ocultar el menú de cada día", cost: false, menu: true,
    },
    {
      id: "dinners", title: "Reservaciones en restaurantes", test: (x) => x.key.startsWith("act-") && (!!RESTAURANT_MEAL[x.nameEn || ""] || /^Reservaci[oó]n para (cenar|comer)/i.test(x.name)),
      label: (x) => (/comer|lunch/i.test(x.name) ? "Comida" : "Cena"),
      one: "reservación", many: "reservaciones", sub: "se pagan en el restaurante", open: "Ver cada reservación", close: "Ocultar las reservaciones", cost: false,
    },
  ];
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  // ── Deposits ──
  const [depLinks, setDepLinks] = useState(p.deposit.links);
  const [depState, setDepState] = useState<"" | "working" | "sent" | "paid" | "error" | "nothing" | "no-email">("");
  const depList = services.filter((x) => needsDeposit(x));
  const depMark = (x: ConciergeService) =>
    x.depositStatus ? (
      <span className={`w-fit rounded-sm px-1.5 py-[1px] text-[11.5px] font-semibold ${x.depositStatus === "paid" ? "bg-[#DDEEDF] text-[#1F6B3A]" : "bg-[#DCE6F2] text-bt-navy"}`}>
        {DEPOSIT_LABEL[x.depositStatus]} · ${depositOf(x).toLocaleString("en-US")}
      </span>
    ) : null;
  const saveNow = () =>
    fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ services, generalNotes: notes, addVat }),
    });
  const depositAction = async (action: "request" | "paid") => {
    const q =
      action === "request"
        ? "¿Enviar al huésped el correo para confirmar los servicios, aceptar la política de cancelación y pagar el depósito?"
        : "¿Marcar como recibido el depósito de todos los servicios pedidos?";
    if (!window.confirm(q)) return;
    setDepState("working");
    try {
      await saveNow(); // prices and notes first
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, links: depLinks }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; services?: ConciergeService[] };
      if (json.services) setServices(json.services);
      if (!res.ok) setDepState(json.error === "nothing" ? "nothing" : json.error === "no-email" ? "no-email" : "error");
      else setDepState(action === "request" ? "sent" : "paid");
    } catch {
      setDepState("error");
    }
  };

  /** "The guest changed this" mark, until the concierge changes the status. */
  const changeMark = (x: ConciergeService) => {
    if (!x.guestChangedAt) return null;
    const [, m, d] = x.guestChangedAt.split("-");
    const mon = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"][Number(m) - 1] || "";
    return (
      <span className="w-fit rounded-sm bg-[#FBEBD3] px-1.5 py-[1px] text-[11.5px] font-semibold text-[#8A4B12]">
        {x.guestChangeKind === "added" ? "Nuevo pedido del huésped" : "El huésped cambió esto"} · {Number(d)} {mon}
      </span>
    );
  };
  const groupOf = (x: ConciergeService) => (x.guestRemoved || x.source === "manual" ? undefined : GROUPS.find((g) => g.test(x)));
  /** "sáb 30 de ene · aterriza 2:29pm" → day "sáb 30 de ene", time "aterriza 2:29pm" */
  const splitWhen = (when: string) => {
    const m = /((?:aterriza|recoger|lands|pickup)\s+)?\d{1,2}(?::\d{2})?\s*[ap]\.?\s*m\.?/i.exec(when);
    const day = (m ? when.replace(m[0], "") : when).replace(/\s*·\s*$|^\s*·\s*/g, "").replace(/\s*·\s*·\s*/g, " · ").trim();
    return { day, time: m ? m[0] : "" };
  };
  const patch = (key: string, change: Partial<ConciergeService>) =>
    setServices((list) =>
      list.map((s) =>
        s._key === key
          ? { ...s, ...change, ...("status" in change ? { guestChangedAt: undefined, guestChangeKind: undefined } : {}) } // the concierge saw the guest's change
          : s
      )
    );
  // Day and time each reservation was booked for: asked for when it's confirmed
  const [booking, setBookingFor] = useState("");
  const bookingOf = services.find((x) => x._key === booking);
  const setStatus = (x: ConciergeService, status: ConciergeService["status"]) => {
    patch(x._key, { status });
    if (status === "confirmed" && asksBooking(x)) setBookingFor(x._key);
  };
  const setCost = (key: string, text: string) => {
    setCosts((c) => ({ ...c, [key]: text }));
    const n = parseFloat(text.replace(/[^0-9.]/g, ""));
    patch(key, { cost: Number.isFinite(n) ? n : null });
  };
  const addService = () => {
    const s = newManualService(p.checkIn);
    setServices((list) => [...list, s]);
    setCosts((c) => ({ ...c, [s._key]: "" }));
  };
  const remove = (key: string) => {
    if (!window.confirm("¿Quitar este servicio?")) return;
    setServices((list) => list.filter((s) => s._key !== key));
  };

  const sendReminder = async () => {
    if (!window.confirm("¿Enviar ahora un recordatorio por correo al huésped?")) return;
    setRemind("sending");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/remind`, { method: "POST" });
      setRemind(res.ok ? "sent" : "error");
    } catch {
      setRemind("error");
    }
  };

  const sendGroceryReminder = async () => {
    if (!window.confirm("¿Enviar ahora al huésped un recordatorio de su lista de despensa?")) return;
    setGrRemind("sending");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/grocery-remind`, { method: "POST" });
      if (res.status === 401) {
        window.location.href = "/concierge/login";
        return;
      }
      setGrRemind(res.ok ? "sent" : "error");
    } catch {
      setGrRemind("error");
    }
  };

  const [famRemind, setFamRemind] = useState<Record<string, "sending" | "sent" | "error">>({});
  const [famCopied, setFamCopied] = useState("");
  const sendFamilyReminder = async (key: string, name: string) => {
    if (!window.confirm(`¿Enviar ahora a ${name} un recordatorio de su lista de despensa?`)) return;
    setFamRemind((m) => ({ ...m, [key]: "sending" }));
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/grocery-remind`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family: key }),
      });
      if (res.status === 401) {
        window.location.href = "/concierge/login";
        return;
      }
      setFamRemind((m) => ({ ...m, [key]: res.ok ? "sent" : "error" }));
    } catch {
      setFamRemind((m) => ({ ...m, [key]: "error" }));
    }
  };
  const copyFamilyLink = async (key: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setFamCopied(key);
      setTimeout(() => setFamCopied(""), 2000);
    } catch {
      window.prompt("Copia el enlace:", link);
    }
  };

  const gr = p.grocery;
  const familyStatus = gr.families.length > 0 && (
    <div className="mt-2 w-full border-l-2 border-bt-gold/60 pl-3">
      <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-charcoal-light">Otras familias del grupo · se cobra al huésped principal</p>
      {gr.families.map((f) => (
        <div key={f.key} className="mt-1.5 flex flex-col items-start gap-1">
          <span className="text-[13.5px] font-semibold text-bt-navy">
            {f.name}
            {f.contact && <span className="font-normal text-bt-charcoal-light"> · {f.contact}</span>}
          </span>
          {f.received ? (
            <span className="rounded-full bg-[#DDEEDF] px-2.5 py-1 text-[12px] font-semibold text-[#1F6B3A]">{f.received} · {f.items} artículo{f.items === 1 ? "" : "s"}</span>
          ) : (
            <>
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${gr.overdue ? "bg-[#F6E0CF] text-[#8A4B12]" : "bg-bt-sand text-[#4A4E55]"}`}>
                {gr.overdue ? `Lista vencida · era el ${gr.deadline}` : `Lista pendiente · fecha límite ${gr.deadline}`}
              </span>
              <span className="text-[12px] text-bt-charcoal-light">{f.reminders}</span>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => copyFamilyLink(f.key, f.link)} className="text-[12.5px] font-semibold text-bt-navy underline underline-offset-4">
                  {famCopied === f.key ? "Enlace copiado ✓" : "Copiar su enlace"}
                </button>
                {f.canRemind && (
                  <button
                    type="button"
                    onClick={() => sendFamilyReminder(f.key, f.name)}
                    disabled={famRemind[f.key] === "sending" || famRemind[f.key] === "sent" || p.demo}
                    className="min-h-[32px] border border-bt-navy px-3 text-[12px] font-semibold text-bt-navy disabled:opacity-60"
                  >
                    {famRemind[f.key] === "sending" ? "Enviando…" : famRemind[f.key] === "sent" ? "Recordatorio enviado ✓" : famRemind[f.key] === "error" ? "No se pudo enviar · reintentar" : "Recordar su lista"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
  const anyGroceryList = !!gr.received || gr.families.some((f) => f.received);
  const groceryStatus = (
    <div className="mt-1.5 flex flex-col items-start gap-1.5">
      {gr.families.length > 0 && <span className="text-[13.5px] font-semibold text-bt-navy">{p.guest} · huésped principal</span>}
      {gr.received ? (
        <>
          <span className="rounded-full bg-[#DDEEDF] px-2.5 py-1 text-[12px] font-semibold text-[#1F6B3A]">{gr.received}</span>
          {gr.lateFee && <span className="text-[12px] font-semibold text-[#8A4B12]">{gr.lateFee}</span>}
        </>
      ) : (
        <>
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${gr.overdue ? "bg-[#F6E0CF] text-[#8A4B12]" : "bg-bt-sand text-[#4A4E55]"}`}>
            {gr.overdue ? `Lista vencida · era el ${gr.deadline}` : `Lista pendiente · fecha límite ${gr.deadline}`}
          </span>
          {gr.overdue && gr.lateFee && <span className="text-[12px] font-semibold text-[#8A4B12]">{gr.lateFee.replace("Llegó tarde: aplica", "Si llega, aplica")}</span>}
          <span className="text-[12px] text-bt-charcoal-light">
            {gr.reminders ? `${gr.reminders} recordatorio${gr.reminders > 1 ? "s" : ""} · último ${gr.lastReminder}` : "Sin recordatorios"}
          </span>
          {gr.canRemind && (
            <button
              type="button"
              onClick={sendGroceryReminder}
              disabled={grRemind === "sending" || grRemind === "sent" || p.demo}
              className="min-h-[36px] border border-bt-navy px-3 text-[12.5px] font-semibold text-bt-navy disabled:opacity-60"
            >
              {grRemind === "sending" ? "Enviando…" : grRemind === "sent" ? "Recordatorio enviado ✓" : grRemind === "error" ? "No se pudo enviar · reintentar" : "Recordar lista de despensa"}
            </button>
          )}
        </>
      )}
      {familyStatus}
      {anyGroceryList && (
        <Link
          href={`/concierge/${encodeURIComponent(p.id)}/despensa`}
          className="text-[13px] font-semibold text-bt-navy underline underline-offset-4"
        >
          {gr.families.length ? "Ver e imprimir las listas" : `Ver lista (${gr.items} artículo${gr.items === 1 ? "" : "s"})`} →
        </Link>
      )}
    </div>
  );
  const hasGroceryRow = services.some((s) => s.key === "grocery");

  const archive = async (on: boolean) => {
    const q = on
      ? "¿Archivar esta renta?\n\nDejará de aparecer en las listas y no se enviarán recordatorios automáticos. No se borra nada: la puedes ver y restaurar en la pestaña \"Archivadas\"."
      : "¿Restaurar esta renta? Volverá a aparecer en las listas.";
    if (!window.confirm(q)) return;
    setArchiving("working");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: on }),
      });
      if (!res.ok) throw new Error();
      setArchiving("idle");
      if (on) router.push("/concierge");
      else router.refresh();
    } catch {
      setArchiving("error");
    }
  };

  const resetGuide = async () => {
    const typed = window.prompt(
      `¿Reiniciar la guía de llegada de ${p.guest}?\n\n` +
        "Se borran las respuestas de la guía, el borrador, la lista de despensa, los servicios de esta renta y el historial de recordatorios. " +
        "El huésped verá la guía vacía con el mismo enlace y los recordatorios automáticos vuelven a empezar. " +
        "Lo que incluye la renta y las notas generales se quedan.\n\nNo se puede deshacer. Escribe REINICIAR para confirmar."
    );
    if (typed === null) return;
    if (typed.trim().toUpperCase() !== "REINICIAR") {
      window.alert("No se reinició: hay que escribir REINICIAR.");
      return;
    }
    setResetting("working");
    try {
      const res = await fetch(`/api/concierge/reservations/${encodeURIComponent(p.id)}/reset`, { method: "POST" });
      if (!res.ok) throw new Error();
      setResetting("idle");
      window.location.reload();
    } catch {
      setResetting("error");
    }
  };

  const t = serviceTotals(services, addVat);
  const pct = t.active ? Math.round((t.confirmed / t.active) * 100) : 0;

  const saveLabel = p.demo
    ? "Vista de prueba: no se guarda"
    : { idle: "", saving: "Guardando…", saved: "Guardado ✓", error: "No se pudo guardar. Revisa tu conexión." }[save];

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-4 pb-16 pt-8 sm:px-6">
      {p.archived && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-bt-gold bg-white px-4 py-3">
          <span className="text-[14px]">
            <b>Renta archivada.</b> No aparece en las listas y no recibe recordatorios automáticos. {p.archived}
          </span>
          <button
            type="button"
            onClick={() => archive(false)}
            disabled={archiving === "working" || p.demo}
            className="min-h-[40px] border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy disabled:opacity-60"
          >
            {archiving === "working" ? "Restaurando…" : "Restaurar"}
          </button>
        </div>
      )}
      {resetting === "error" && (
        <p role="alert" className="border-l-2 border-[#8A4B12] bg-white px-4 py-3 text-[14px] text-[#8A4B12]">No se pudo reiniciar la guía. Revisa tu conexión e intenta de nuevo.</p>
      )}
      {archiving === "error" && (
        <p role="alert" className="border-l-2 border-[#8A4B12] bg-white px-4 py-3 text-[14px] text-[#8A4B12]">No se pudo cambiar. Revisa tu conexión e intenta de nuevo.</p>
      )}
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text">{[p.bookingId, p.villa].filter(Boolean).join(" · ")}</span>
          <h1 className="m-0 font-serif text-[40px] font-medium leading-none text-bt-navy sm:text-[44px]">{p.guest}</h1>
          <span className="text-[15px]">{p.dates}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`text-[13px] ${save === "error" ? "text-[#8A4B12]" : "text-bt-charcoal-light"}`} aria-live="polite">{saveLabel}</span>
          <Link
            href={`/concierge/${encodeURIComponent(p.id)}/cuenta`}
            className="flex min-h-[44px] items-center bg-bt-navy px-5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white no-underline hover:bg-bt-navy-light"
          >
            Estado de cuenta
          </Link>
          <Link
            href={`/concierge/${encodeURIComponent(p.id)}/itinerario`}
            className="flex min-h-[44px] items-center border border-bt-navy bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.1em] text-bt-navy no-underline hover:bg-bt-cream"
          >
            Itinerario PDF
          </Link>
          {p.canReset && (
            <button
              type="button"
              onClick={resetGuide}
              disabled={resetting === "working" || p.demo}
              title={p.demo ? "No disponible en la vista de prueba" : "Borrar lo que se contestó en la guía (por ejemplo, después de una prueba)"}
              className="flex min-h-[44px] items-center border border-bt-sand-dark bg-white px-4 text-[13px] font-semibold text-bt-charcoal-light hover:border-[#8A4B12] hover:text-[#8A4B12] disabled:opacity-60"
            >
              {resetting === "working" ? "Reiniciando…" : "Reiniciar guía"}
            </button>
          )}
          {!p.archived && (
            <button
              type="button"
              onClick={() => archive(true)}
              disabled={archiving === "working" || p.demo}
              title={p.demo ? "No disponible en la vista de prueba" : "Ocultar esta renta de las listas (prueba, cancelada…)"}
              className="flex min-h-[44px] items-center border border-bt-sand-dark bg-white px-4 text-[13px] font-semibold text-bt-charcoal-light hover:border-bt-navy hover:text-bt-navy disabled:opacity-60"
            >
              {archiving === "working" ? "Archivando…" : "Archivar"}
            </button>
          )}
        </div>
      </div>

      {bookingOf && (
        <BookingPicker
          key={bookingOf._key}
          s={bookingOf}
          subtitle={[p.guest, bookingOf.detail !== "—" ? bookingOf.detail : ""].filter(Boolean).join(" · ")}
          checkIn={p.checkIn}
          checkOut={p.checkOut}
          onClose={() => setBookingFor("")}
          onClear={() => { setServices((l) => l.map((x) => (x._key === bookingOf._key ? clearBooking(x) : x))); setBookingFor(""); }}
          onSave={(date, time, confirm) => {
            setServices((l) => l.map((x) => (x._key === bookingOf._key ? { ...setBooking(x, date, time), ...(confirm ? { status: "confirmed" as const } : {}), guestChangedAt: undefined, guestChangeKind: undefined } : x)));
            setBookingFor("");
          }}
        />
      )}
      <SetupCard id={p.id} demo={p.demo} {...p.setup} />

      {/* Info cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1.5 border border-bt-sand bg-white px-5 py-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text">Contacto</span>
          {p.contact.map((c) => (
            <span key={c} className="break-all text-[14px]">{c}</span>
          ))}
          {p.arrival && <span className="text-[13px] text-bt-charcoal-light">{p.arrival}</span>}
          {p.contact.some((c) => /@/.test(c)) && (
            <a
              href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(p.contact.filter((c) => /@/.test(c)).join(" OR "))}`}
              target="_blank"
              rel="noopener"
              className="text-[13px] font-semibold text-bt-navy underline underline-offset-4"
            >
              Ver conversación en Gmail ↗
            </a>
          )}
        </div>
        <div className="flex flex-col items-start gap-2 border border-bt-sand bg-white px-5 py-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text">Guía de llegada</span>
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${GUIDE_STYLE[p.guide.pending ? "incomplete" : p.guide.state]}`}>{p.guide.label}</span>
          <span className="text-[13px] text-bt-charcoal-light">{p.guide.note}</span>
          {p.reminders.length > 0 && (
            <span className="text-[12px] text-bt-charcoal-light">Último: {p.reminders[p.reminders.length - 1].at} ({p.reminders[p.reminders.length - 1].by})</span>
          )}
          {!p.archived && (
            <a
              href={p.guideEdit.link}
              target="_blank"
              rel="noopener"
              className="text-[13px] font-semibold text-bt-navy underline underline-offset-4"
            >
              Editar la guía como concierge ↗
            </a>
          )}
          {p.guideEdit.last && <span className="text-[12px] text-bt-charcoal-light">Cambiada por el concierge: {p.guideEdit.last}</span>}
          {p.canRemind && (
            <button
              type="button"
              onClick={sendReminder}
              disabled={remind === "sending" || remind === "sent"}
              className="mt-1 min-h-[40px] border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy disabled:opacity-60"
            >
              {remind === "sending" ? "Enviando…" : remind === "sent" ? "Recordatorio enviado ✓" : remind === "error" ? "No se pudo enviar · reintentar" : "Enviar recordatorio ahora"}
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2 border border-bt-sand bg-white px-5 py-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text">Avance</span>
          <span className="font-serif text-[30px] leading-none text-bt-navy">{t.active ? `${t.confirmed} de ${t.active} confirmados` : "Sin servicios"}</span>
          <span className="block h-[6px] overflow-hidden rounded-full bg-bt-sand">
            <span className="block h-[6px] bg-bt-gold" style={{ width: `${pct}%` }} />
          </span>
        </div>
      </div>

      {p.guideOpen && !p.archived && <GuideOpenCard id={p.id} demo={p.demo} {...p.guideOpen} />}

      {/* What the guest asked by email, item by item */}
      <FollowupCard ownerId={p.followup.ownerId} initial={p.followup.items} shared={p.followup.shared} isOwner={p.followup.ownerId === p.id} />

      {/* Deposits to book with suppliers */}
      {depList.length > 0 && (() => {
        const noPrice = depList.filter((x) => !(x.cost || 0));
        const toAsk = depList.filter((x) => (x.cost || 0) > 0 && !x.depositStatus);
        const asked = depList.filter((x) => x.depositStatus === "requested" || x.depositStatus === "accepted");
        const paidL = depList.filter((x) => x.depositStatus === "paid");
        const sum = (l: ConciergeService[]) => l.reduce((n, x) => n + depositOf(x), 0);
        const m = (n: number) => `$${n.toLocaleString("en-US")}`;
        return (
          <div className="border border-bt-sand bg-white px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="m-0 font-serif text-[24px] font-medium text-bt-navy">Depósitos para reservar (50%)</h2>
              <span className="text-[13px] text-bt-charcoal-light">Servicios con proveedor que se cobran al huésped</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <div><span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light">Falta precio</span><b className="text-[16px] text-bt-navy">{noPrice.length}</b></div>
              <div><span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light">Por pedir</span><b className="text-[16px] text-bt-navy">{toAsk.length} · {m(sum(toAsk))}</b></div>
              <div><span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light">Pedido</span><b className="text-[16px] text-bt-navy">{asked.length} · {m(sum(asked))}</b></div>
              <div><span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light">Recibido</span><b className="text-[16px] text-[#1F6B3A]">{paidL.length} · {m(sum(paidL))}</b></div>
            </div>
            {noPrice.length > 0 && (
              <p className="m-0 mt-2 text-[13px] text-[#8A4B12]">
                Pon el costo de {noPrice.length === 1 ? "este servicio" : "estos servicios"} para poder pedir el depósito: {noPrice.map((x) => x.name).slice(0, 4).join(", ")}{noPrice.length > 4 ? "…" : ""}
              </p>
            )}
            {p.deposit.accepted && <p className="m-0 mt-2 text-[13px] text-[#1F6B3A]">✓ El huésped aceptó la política de cancelación · {p.deposit.accepted}</p>}
            <label className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light" htmlFor="dep-links">
              Enlace(s) de pago con tarjeta · monto del depósito + 4% · uno por línea (opcional: siempre se muestra la transferencia)
            </label>
            <textarea
              id="dep-links"
              rows={2}
              value={depLinks}
              onChange={(e) => setDepLinks(e.target.value)}
              placeholder="https://…"
              className="mt-1 w-full border border-bt-sand-dark px-3 py-2 text-[13px]"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => depositAction("request")}
                disabled={p.demo || depState === "working" || !p.deposit.canEmail || (toAsk.length === 0 && asked.length === 0)}
                className="min-h-[42px] bg-bt-navy px-4 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {asked.length && !toAsk.length ? "Volver a enviar el correo del depósito" : "Pedir depósito al huésped"}
              </button>
              <button
                type="button"
                onClick={() => depositAction("paid")}
                disabled={p.demo || depState === "working" || asked.length === 0}
                className="min-h-[42px] border border-bt-navy px-4 text-[13px] font-semibold text-bt-navy disabled:opacity-50"
              >
                Depósito recibido
              </button>
              <a href={p.deposit.guestLink} target="_blank" rel="noopener" className="text-[13px] text-bt-navy underline underline-offset-4">Ver la página del huésped</a>
              <span className="text-[13px] text-bt-charcoal-light" aria-live="polite">
                {p.demo
                  ? "Vista de prueba: no se envía"
                  : { "": "", working: "Un momento…", sent: "Correo enviado al huésped ✓", paid: "Marcado como recibido ✓", error: "No se pudo. Revisa tu conexión.", nothing: "No hay servicios con precio por pedir.", "no-email": "El huésped no tiene correo." }[depState]}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Services */}
      <div className="border border-bt-sand bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bt-sand px-5 py-4 sm:px-6">
          <h2 className="m-0 font-serif text-[28px] font-medium text-bt-navy">Servicios solicitados</h2>
          <span className="text-[13px] text-bt-charcoal-light">Toca el estado para cambiarlo · el costo es lo que se cobra al huésped (MXN)</span>
        </div>

        <div className="hidden grid-cols-[2.2fr_1.3fr_1.1fr_1.1fr_2fr_0.9fr] gap-4 bg-bt-cream px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-bt-charcoal-light lg:grid">
          <span>Servicio</span><span>Fecha y hora</span><span>Estado</span><span>Costo (MXN)</span><span>Notas</span><span>Cobrar</span>
        </div>

        {!hasGroceryRow && anyGroceryList && (
          <div className="flex flex-col gap-1 border-b border-bt-sand px-4 py-4 sm:px-6">
            <span className="text-[14px] font-semibold text-bt-navy">Lista de despensa</span>
            <span className="text-[13px] text-bt-charcoal-light">El huésped envió una lista aunque no pidió la despensa en su guía.</span>
            {groceryStatus}
          </div>
        )}

        {services.some(includedInRent) && (
          <p className="border-b border-bt-sand px-4 py-3 text-[13px] text-bt-charcoal-light sm:px-6">
            Los desayunos y comidas incluidos en la renta no son servicios por coordinar: los platillos y la hora de cada día están en el{" "}
            <Link href={`/concierge/${encodeURIComponent(p.id)}/itinerario`} className="font-semibold text-bt-navy underline underline-offset-4">Itinerario PDF</Link>.
          </p>
        )}
        {services.filter((s) => !includedInRent(s)).length === 0 && (
          <p className="px-6 py-8 text-[15px] text-bt-charcoal-light">
            {p.guide.state === "received" ? "El huésped no pidió servicios." : "Aparecerán aquí cuando el huésped envíe su guía de llegada."}
          </p>
        )}

        {services.map((s) => {
          // Included in the rent (breakfasts, chef's menu, meals by the villa's cook): not a service to coordinate.
          // Kept in the data for the itinerary, not shown here.
          if (includedInRent(s)) return null;
          const g = groupOf(s);
          if (g) {
            const list = services.filter((x) => groupOf(x) === g);
            if (list[0]._key !== s._key) return null; // the whole group is drawn at its first item
            const shown = !!openGroups[g.id];
            const live = list.filter((x) => !isOff(x.status));
            const done = live.filter((x) => x.status === "confirmed").length;
            const offCount = list.length - live.length;
            // The group's status comes from the services still on: cancelled or unavailable ones don't make it "Pendiente".
            // Mixed active statuses show the least advanced one (pending → requested → confirmed).
            const RANK: Record<string, number> = { pending: 0, requested: 1, confirmed: 2 };
            const base = live.length ? live : list;
            const same = base.every((x) => x.status === base[0].status) ? base[0].status : null;
            const groupValue = same || (live.length ? live.reduce((m, x) => ((RANK[x.status] ?? 0) < (RANK[m.status] ?? 0) ? x : m)).status : "cancelled");
            const total = live.filter((x) => x.charge).reduce((n, x) => n + (x.cost || 0), 0);
            const byDate = [...list].sort((x, y) => x.sortDate.localeCompare(y.sortDate));
            const first = splitWhen(byDate[0].when).day;
            const last = splitWhen(byDate[byDate.length - 1].when).day;
            const detailOf = (x: ConciergeService) => (g.menu ? x.detail.replace(/\s*·\s*fruta, jugo, café, granola y yogurt$/, "") : x.detail);
            return (
              <div key={g.id} className="border-t border-bt-sand first:border-t-0 lg:first:border-t">
                <div className="grid grid-cols-1 gap-3 px-4 py-4 sm:px-6 lg:grid-cols-[2.2fr_1.3fr_1.1fr_1.1fr_2fr_0.9fr] lg:items-center lg:gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[14px] font-semibold text-bt-navy">{g.title}</span>
                    <span className="text-[13px] text-bt-charcoal-light">{[`${list.length} ${list.length === 1 ? g.one : g.many}`, g.sub].filter(Boolean).join(" · ")}</span>
                    {list.some((x) => x.guestChangedAt) && (
                      <span className="w-fit rounded-sm bg-[#FBEBD3] px-1.5 py-[1px] text-[11.5px] font-semibold text-[#8A4B12]">
                        {list.filter((x) => x.guestChangedAt).length} con cambios del huésped · ábrelo para verlos
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenGroups((o) => ({ ...o, [g.id]: !shown }))}
                      aria-expanded={shown}
                      className="mt-0.5 flex w-fit items-center gap-1.5 text-[13px] font-semibold text-bt-navy underline underline-offset-4"
                    >
                      {shown ? g.close : g.open}
                      <svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className={shown ? "rotate-180" : ""}><polyline points="6 9 12 15 18 9" /></svg>
                    </button>
                  </div>
                  <span className="text-[13px]">{first}{last && last !== first ? ` → ${last}` : ""}</span>
                  <div className="flex flex-col items-start gap-1">
                    <StatusSelect
                      label={`Estado de todos: ${g.title}`}
                      value={groupValue}
                      // Changes all of them, except that confirming or requesting doesn't bring back the cancelled ones
                      onChange={(v) => setServices((all) => all.map((x) => (groupOf(x) === g && (isOff(v) || !live.length || !isOff(x.status)) ? { ...x, status: v, guestChangedAt: undefined, guestChangeKind: undefined } : x)))}
                    />
                    <span className="text-[12px] text-bt-charcoal-light">
                      {same ? "Cambia todos" : "Mixto"}
                      {live.length ? ` · ${done} de ${live.length} confirmados` : ""}
                      {offCount ? ` · ${offCount} ${list.filter((x) => x.status === "cancelled").length === offCount ? (offCount === 1 ? "cancelado" : "cancelados") : offCount === 1 ? "fuera" : "fuera (cancelados o no disponibles)"}` : ""}
                    </span>
                  </div>
                  <span className={`text-[13px] ${g.cost ? "font-semibold text-bt-navy" : "text-bt-charcoal-light"}`}>{g.cost ? `$${total.toLocaleString("en-US")}` : "Sin costo"}</span>
                  <span className="text-[12px] text-bt-charcoal-light">Notas de cada uno en la lista</span>
                  <span className="text-[13px] text-bt-charcoal-light">{g.cost ? "Cada uno" : "No"}</span>
                </div>
                {shown && (
                  <div className="mx-4 mb-4 border border-bt-sand sm:mx-6">
                    {list.map((x) => {
                      const w = splitWhen(x.when);
                      const xOff = isOff(x.status);
                      return (
                        <div
                          key={x._key}
                          className={`grid grid-cols-1 gap-2 border-t border-bt-sand px-3 py-2 first:border-t-0 md:items-center md:gap-3 ${g.cost ? "md:grid-cols-[140px_1fr_auto_100px_170px_56px]" : "md:grid-cols-[200px_1fr_auto_200px]"} ${xOff ? "bg-bt-cream/50" : ""}`}
                        >
                          <BookingCell s={x} onOpen={() => setBookingFor(x._key)}>
                            {/^(act|cel)-/.test(x.key) ? undefined : (
                              <span className="text-[13px] font-semibold text-bt-navy">
                                {w.day} <span className="font-normal text-bt-charcoal-light">{w.time}</span>
                              </span>
                            )}
                          </BookingCell>
                          <span className={`text-[13px] ${xOff ? "text-bt-charcoal-light line-through" : ""}`}>
                            {g.label && <b className="font-semibold text-bt-navy">{g.label(x)} · </b>}
                            {detailOf(x)}
                            {x.guestChangedAt && <span className="mt-0.5 block">{changeMark(x)}</span>}
                            {x.depositStatus && <span className="mt-0.5 block">{depMark(x)}</span>}
                          </span>
                          <StatusSelect label={`Estado: ${x.name} ${w.day}`} value={x.status} onChange={(v) => setStatus(x, v)} />
                          {g.cost && (
                            <label className="flex min-h-[34px] items-center gap-1 border border-bt-sand-dark bg-white px-2">
                              <span className="text-[12px] text-bt-charcoal-light">$</span>
                              <input
                                aria-label={`Costo: ${x.name} ${w.day}`}
                                inputMode="decimal"
                                value={costs[x._key] ?? ""}
                                onChange={(e) => setCost(x._key, e.target.value)}
                                placeholder="—"
                                className="w-full border-0 bg-transparent text-[13px] outline-none"
                              />
                            </label>
                          )}
                          <input
                            aria-label={`Notas: ${x.name} ${w.day}`}
                            value={x.notes}
                            onChange={(e) => patch(x._key, { notes: e.target.value })}
                            placeholder="Agregar nota"
                            className="min-h-[34px] w-full border border-bt-sand-dark px-2.5 text-[13px]"
                          />
                          {g.cost && (
                            <label className="flex items-center gap-1.5 text-[12px]" title="Cobrar al huésped">
                              <input type="checkbox" checked={x.charge} onChange={() => patch(x._key, { charge: !x.charge })} className="h-[16px] w-[16px] accent-bt-navy" />
                              <span className="md:hidden">Cobrar al huésped</span>
                              <span className="hidden md:inline">{x.charge ? "Sí" : "No"}</span>
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          const manual = s.source === "manual";
          const off = isOff(s.status) || s.guestRemoved;
          return (
            <div
              key={s._key}
              className={`grid grid-cols-1 gap-3 border-t border-bt-sand px-4 py-4 first:border-t-0 sm:px-6 lg:grid-cols-[2.2fr_1.3fr_1.1fr_1.1fr_2fr_0.9fr] lg:items-center lg:gap-4 lg:first:border-t ${off ? "bg-bt-cream/50" : ""}`}
            >
              <div className="flex flex-col gap-1">
                {manual ? (
                  <input
                    aria-label="Nombre del servicio"
                    value={s.name}
                    onChange={(e) => patch(s._key, { name: e.target.value })}
                    placeholder="¿Qué servicio?"
                    className="min-h-[40px] border border-bt-sand-dark px-3 text-[14px] font-semibold text-bt-navy"
                  />
                ) : (
                  <span className={`text-[14px] font-semibold ${off ? "text-bt-charcoal-light line-through" : "text-bt-navy"}`}>{s.name}</span>
                )}
                <span className="text-[13px] text-bt-charcoal-light">{s.detail}</span>
                {s.guestRemoved && <span className="text-[12px] font-semibold text-[#8A4B12]">El huésped ya no lo pide en su guía</span>}
                {!s.guestRemoved && changeMark(s)}
                {depMark(s)}
                {s.key === "grocery" && !s.guestRemoved && groceryStatus}
              </div>

              <div className="flex items-center gap-2 lg:block">
                <span className="w-[86px] shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light lg:hidden">Fecha</span>
                <BookingCell s={s} onOpen={() => setBookingFor(s._key)} />
              </div>

              <div className="flex items-center gap-2 lg:block">
                <span className="w-[86px] shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light lg:hidden">Estado</span>
                <StatusSelect label={`Estado de ${s.name || "servicio"}`} value={s.status} onChange={(v) => setStatus(s, v)} />
              </div>

              <div className="flex items-center gap-2 lg:block">
                <span className="w-[86px] shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light lg:hidden">Costo</span>
                <label className="flex min-h-[40px] w-full items-center gap-1.5 border border-bt-sand-dark bg-white px-2.5">
                  <span className="text-[13px] text-bt-charcoal-light">$</span>
                  <input
                    aria-label={`Costo de ${s.name || "servicio"}`}
                    inputMode="decimal"
                    value={costs[s._key] ?? ""}
                    onChange={(e) => setCost(s._key, e.target.value)}
                    placeholder="—"
                    className="w-full border-0 bg-transparent text-[14px] outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2 lg:block">
                <span className="w-[86px] shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-bt-charcoal-light lg:hidden">Notas</span>
                <input
                  aria-label={`Notas de ${s.name || "servicio"}`}
                  value={s.notes}
                  onChange={(e) => patch(s._key, { notes: e.target.value })}
                  placeholder="Agregar nota"
                  className="min-h-[40px] w-full border border-bt-sand-dark px-3 text-[13px]"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={s.charge} onChange={() => patch(s._key, { charge: !s.charge })} className="h-[18px] w-[18px] accent-bt-navy" />
                  <span className="lg:hidden">Cobrar al huésped</span>
                  <span className="hidden lg:inline">{s.charge ? "Sí" : "No"}</span>
                </label>
                {(manual || s.guestRemoved) && (
                  <button type="button" onClick={() => remove(s._key)} aria-label="Quitar servicio" className="min-h-[34px] px-2 text-[12px] text-bt-charcoal-light underline underline-offset-4">
                    Quitar
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <div className="border-t border-bt-sand px-5 py-4 sm:px-6">
          <button type="button" onClick={addService} className="min-h-[44px] border-b border-bt-gold px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-bt-navy">
            + Agregar servicio durante la estancia
          </button>
        </div>
      </div>

      {/* Notes + totals */}
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-2.5 border border-bt-sand bg-white px-5 py-5 sm:px-6">
          <label htmlFor="general-notes" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-text">
            Notas generales de la renta
          </label>
          <textarea
            id="general-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. llegan con perro pequeño; prefieren que el chef no use cilantro."
            className="resize-y border border-bt-sand-dark p-3 text-[14px]"
          />
          {p.summary && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[13px] font-semibold text-bt-navy">Ver las respuestas completas del huésped</summary>
              <pre className="mt-3 max-h-[420px] overflow-auto whitespace-pre-wrap bg-bt-cream p-4 font-sans text-[13px] leading-relaxed">{p.summary}</pre>
            </details>
          )}
        </div>
        <div className="flex flex-[1_1_320px] flex-col gap-2.5 bg-bt-navy px-6 py-5 text-white">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bt-gold-light">Cobro en el check-out</span>
          <div className="flex justify-between text-[14px]"><span>Subtotal ({t.charged} servicios)</span><span>{money(t.subtotal)}</span></div>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-[14px] text-bt-mist">
            <span className="flex items-center gap-2">
              <input type="checkbox" checked={addVat} onChange={() => setAddVat(!addVat)} className="h-4 w-4 accent-bt-gold" />
              IVA 16%
            </span>
            <span>{money(t.vat)}</span>
          </label>
          <div className="h-px bg-bt-navy-light" />
          <div className="flex items-baseline justify-between"><span className="text-[14px]">Total</span><span className="font-serif text-[34px]">MXN {money(t.total)}</span></div>
          <span className="text-[12px] text-bt-mist">No cuenta servicios no disponibles ni los que no se cobran.</span>
        </div>
      </div>
    </div>
  );
}
