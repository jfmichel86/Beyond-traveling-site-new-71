import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/conciergeAuth";
import { BABY_ITEMS, DIET_TAGS, fmtDate, groupCounts, isPartnerBooking, parseTime, setupOf, specialBreakfast, villaArrivalWindow, carArrivalWindow, mealsOut, personDates, RESTAURANT_MEAL, pickupFor, rideOf, VEHICLES } from "@/lib/arrival";
import type { ConciergeService, ServiceStatus } from "@/lib/conciergeServices";
import { includedInRent } from "@/lib/conciergeServices";
import { checkInMoment, checkOutMoment } from "@/lib/checkInOut";
import { juiceText } from "@/lib/dishChoices";
import { EMERGENCY_CONTACT, houseNotes } from "@/lib/houseNotes";
import PanelTop from "../../PanelTop";
import PrintButton from "../cuenta/PrintButton";
import { loadOne, loadVillaSetup, nights, servicesOf } from "../../data";
import { GROCERY_WHATSAPP, GROCERY_EMAIL } from "@/lib/groceries";

export const dynamic = "force-dynamic";

/** Saved PDF / browser tab: "Itinerary - Guest Name". */
export async function generateMetadata({ params, searchParams }: { params: { id: string }; searchParams: { v?: string } }) {
  const version = searchParams?.v === "huesped" ? "Guest version" : "Uso Interno";
  if (!getSession()) return { title: { absolute: "Itinerary" } };
  const r = await loadOne(decodeURIComponent(params.id)).catch(() => null);
  const name = (r?.answers?.main?.name || r?.guestName || "").trim();
  return { title: { absolute: ["Itinerary", name, version].filter(Boolean).join(" - ") } };
}

const fold = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** Days of the week and months always start with a capital letter ("Sáb, 30 de Ene de 2027"). */
const DATE_WORDS = /(^|[^a-záéíóúñ])(lunes|martes|miércoles|jueves|viernes|sábado|domingo|lun|mar|mié|jue|vie|sáb|dom|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|abr|may|jun|jul|ago|sept|sep|oct|nov|dic)(?=[^a-záéíóúñ]|$)/g;
const capDates = (x: string) => x.replace(DATE_WORDS, (_m, pre: string, w: string) => pre + w.charAt(0).toUpperCase() + w.slice(1));
/** Same date words inside a line ("sáb 30 de ene"), without touching other words like "mar" (sea). */
const capInline = (x: string) =>
  x
    .replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom)(\.?,?\s+\d)/gi, (_m, p: string, w: string, r: string) => p + w.charAt(0).toUpperCase() + w.slice(1) + r)
    .replace(/(\d\s+de\s+)(ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));
/** Times always as "2:29 pm" ("2:29pm", "2pm", "2 PM" → "2:29 pm", "2:00 pm"). */
const fixTimes = (x: string) =>
  x.replace(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\b\.?/gi, (_m, h: string, mm: string | undefined, ap: string) => `${Number(h)}:${mm || "00"} ${ap.toLowerCase()}m`);
/** "1 personas" → "1 persona" (older saved services). */
const fixPeople = (x: string) => x.replace(/\b1 personas\b/g, "1 persona").replace(/\b1 people\b/g, "1 person");
const tidy = (x: string) => fixPeople(fixTimes(capInline(x)));
const BASICS = /\s*·\s*(fruta, jugo, café, granola y yogurt|fruit, juice, coffee, granola and yogurt)\s*$/i;
const waPretty = (n: string) => n.replace(/^52(\d{2})(\d{4})(\d{4})$/, "+52 $1 $2 $3");

/** Services that belong to the whole stay, not to a day. */
const STAY_KEYS = /^(access-cards|cart-|baby-items|grocery|chef-menu)/;
const TIME_RE = /(\d{1,2}:\d{2}\s*[ap]\.?\s*m\.?)/i;

/**
 * Full itinerary of a rental, to print or save as PDF.
 *  /itinerario            → internal version (Spanish): statuses, notes, contact, guest's and concierge's notes
 *  /itinerario?v=huesped  → guest version (guest's language): every service with its status, no prices, no notes
 */
export default async function ItineraryPage({ params, searchParams }: { params: { id: string }; searchParams: { v?: string } }) {
  const session = getSession();
  if (!session) redirect("/concierge/login");
  const id = decodeURIComponent(params.id);
  const r = await loadOne(id);
  if (!r) notFound();

  const guestVersion = searchParams.v === "huesped";
  const guestLang = r.draftLang === "es" || (!r.draftLang && r.language === "es");
  const es = guestVersion ? guestLang : true;
  const t = (en: string, esText: string) => (es ? esText : en);
  const a = r.answers;
  const setup = setupOf(r);
  const guest = a?.main.name || r.guestName;
  const mr = isPartnerBooking(r.id);

  const STATUS: Record<ServiceStatus, { label: string; cls: string }> = guestVersion
    ? {
        confirmed: { label: t("Confirmed", "Confirmado"), cls: "bg-[#DDEEDF] text-[#1F6B3A]" },
        requested: { label: t("In progress", "En proceso"), cls: "bg-[#DCE6F2] text-bt-navy" },
        pending: { label: t("To confirm", "Por confirmar"), cls: "bg-bt-sand text-[#4A4E55]" },
        unavailable: { label: t("Not available", "No disponible"), cls: "bg-[#F6E0CF] text-[#8A4B12]" },
        cancelled: { label: t("Cancelled", "Cancelado"), cls: "bg-[#E4E4E4] text-[#5A5E65]" },
      }
    : {
        confirmed: { label: "Confirmado", cls: "bg-[#DDEEDF] text-[#1F6B3A]" },
        requested: { label: "Solicitado", cls: "bg-[#DCE6F2] text-bt-navy" },
        pending: { label: "Pendiente", cls: "bg-bt-sand text-[#4A4E55]" },
        unavailable: { label: "No disponible", cls: "bg-[#F6E0CF] text-[#8A4B12]" },
        cancelled: { label: "Cancelado", cls: "bg-[#E4E4E4] text-[#5A5E65]" },
      };
  const Pill = ({ s }: { s: ServiceStatus }) => {
    // Guest version: only what is decided (✓ confirmed, not available, cancelled); the rest is being arranged
    if (guestVersion && (s === "pending" || s === "requested")) return <span />;
    if (guestVersion && s === "confirmed") return <span className={`whitespace-nowrap rounded-full px-1.5 py-[1px] text-[9.5px] font-semibold leading-tight ${STATUS.confirmed.cls}`}>✓ {STATUS.confirmed.label}</span>;
    const st = STATUS[s] || STATUS.pending;
    return <span className={`whitespace-nowrap rounded-full px-1.5 py-[1px] text-[9.5px] font-semibold leading-tight ${st.cls}`}>{st.label}</span>;
  };

  const parties = new Set([...(a?.arrivals || []), ...(a?.departures || [])].map((f) => fold(f.party || "")).filter(Boolean));
  /** Guest version: drop amounts (MXN, USD, %), the family name on transfers and "(request)". */
  const clean = (text: string) =>
    !guestVersion
      ? text
      : text
          .replace(/\s*\((request|solicitud)\)/gi, "")
          .split(/\s+·\s+/)
          .map((seg) => seg.replace(/[,;]?\s*(plus|más)\s+(the|el)\s+cost.*$/i, "").trim())
          .filter((seg) => seg && !/(\bMXN\b|\bUSD\b|US\$|\$\s?\d|\d\s?%)/i.test(seg) && !parties.has(fold(seg)))
          .join(" · ");
  const pick = (s: ConciergeService, k: "name" | "detail" | "when") => {
    const en = k === "name" ? s.nameEn : k === "detail" ? s.detailEn : s.whenEn;
    const v = (es ? s[k] : en || s[k]) || "";
    return k === "name" ? v : clean(v);
  };

  const all = servicesOf(r).filter((s) => !s.guestRemoved && (s.name || "").trim());
  const stay = all.filter((s) => STAY_KEYS.test(s.key));
  const dated = all.filter((s) => !STAY_KEYS.test(s.key));

  // ── Day by day ──────────────────────────────────────────────────────────
  type Row = { key: string; time: string; timeLabel?: string; title: string; detail: string; status?: ServiceStatus; note?: string; off?: boolean };
  const days = new Map<string, Row[]>();
  const push = (iso: string, row: Row) => {
    if (!days.has(iso)) days.set(iso, []);
    days.get(iso)!.push(row);
  };
  const flightName = (f: { airline: string; flight: string; private?: boolean }) => (f.private ? t("private flight", "vuelo privado") : `${f.airline} ${f.flight}`.trim());

  // Arrival (by car: told in the check-in line, at the same time)
  let byCar = "";
  if (a?.transport === "no") {
    const o = a.ownArrival;
    if (a.ownMode === "car") {
      const w = carArrivalWindow(o.time);
      byCar = [t("arriving by car", "llegan en auto"), w ? t(`your concierge waits for you ${w.from}–${w.to}`, `tu concierge te espera de ${w.from} a ${w.to}`) : ""].filter(Boolean).join(" · ");
    } else if (a.ownMode === "flight") {
      const w = villaArrivalWindow(o.time);
      push(o.date || r.checkIn, {
        key: "arrival-own",
        time: o.time,
        title: t("Arrival", "Llegada"),
        detail: [
          `${flightName(o)} ${t("lands", "aterriza")} ${o.time ? (o.private ? "~" : "") + o.time : t("(time to be confirmed)", "(hora por confirmar)")}`,
          t("own transportation", "transporte propio"),
          w ? t(`at the villa ~${w.eta}`, `a la villa ~${w.eta}`) : "",
        ].filter(Boolean).join(" · "),
      });
    }
  }
  // Departure on their own (no transfer): by car, or their own flight
  if (a?.transport === "no" && (a.ownMode === "car" || a.ownMode === "flight")) {
    const o = a.ownDeparture;
    push(o.date || r.checkOut, {
      key: "departure-own",
      time: o.time,
      title: a.ownMode === "car" ? t("Leaving the villa (by car)", "Salida de la villa (en auto)") : t("Departure", "Salida"),
      detail: a.ownMode === "car" ? "" : [`${flightName(o)} ${t("departs", "sale")} ${o.time || t("(time to be confirmed)", "(hora por confirmar)")}`, t("own transportation", "transporte propio")].join(" · "),
    });
  }
  for (const s of dated) {
    // An activity for "any day" (or without days) goes under "Fecha por confirmar" until the concierge books it
    const iso = !s.setDate && s.key.startsWith("act-") && s.asked && !s.asked.length ? "" : s.sortDate || "";
    // "sáb 19 dic · aterriza 3:45 pm" → time 3:45 pm (label "aterriza" dropped, "recoger" kept under the time)
    let when = capDates(pick(s, "when"));
    // Leading date ("sáb, 19 de dic", "sáb 19 dic", "Sat, Dec 19"): already shown in the day title
    if (iso) when = when.replace(/^\s*[a-záéíóú]{2,4}\.?,?\s+(\d{1,2}(\s+de)?\s+[a-záéíóú]{3,}\.?|[a-z]{3,}\.?\s+\d{1,2})\s*·?\s*/i, "");
    const m = /(?:\b(lands|aterriza|pickup|recoger)\s+)?(\d{1,2}:\d{2}\s*[ap]\.?\s*m\.?)/i.exec(when);
    const time = m ? m[2] : "";
    const timeLabel = m && m[1] ? (/pickup|recoger/i.test(m[1]) ? t("pickup", "recoger") : t("lands", "aterriza")) : undefined;
    if (m) when = when.replace(m[0], "");
    let detail = [when, pick(s, "detail")]
      .map((x) => x.replace(/^\s*·\s*|\s*·\s*$/g, "").trim())
      .filter(Boolean)
      .join(" · ");
    // Breakfast: the basics are said once, above the list
    if (s.key.startsWith("breakfast-")) detail = detail.replace(BASICS, "").replace(/^(fruta, jugo, café, granola y yogurt|fruit, juice, coffee, granola and yogurt)$/i, t("Fruit, juice, coffee, granola and yogurt only", "Solo fruta, jugo, café, granola y yogurt"));
    detail = tidy(detail);
    // Arrival transfer: add the estimated time at the villa
    if (s.key.startsWith("arr-") && a) {
      const f = a.arrivals.find((x) => `arr-${x.id}` === s.key);
      const w = f ? villaArrivalWindow(rideOf(a.arrivals, f, false).landing) : null;
      if (w) detail += t(` · at the villa ~${w.eta}`, ` · a la villa ~${w.eta}`);
    }
    // Included in the rent (breakfasts, meals by the villa's cook): no status, always happening
    const included = includedInRent(s);
    push(iso, { key: s.key, time: fixTimes(time), timeLabel, title: pick(s, "name"), detail, status: included ? undefined : s.status, note: s.notes, off: s.status === "unavailable" || s.status === "cancelled" });
  }
  // Included meals the group won't have at the villa: the cook knows not to prepare them (unless a restaurant is already listed)
  for (const m of a?.meals || [])
    for (const meal of mealsOut(r, a, m)) {
      if (meal !== "breakfast" && dated.some((s) => s.sortDate === m.date && s.status !== "unavailable" && s.status !== "cancelled" && s.key.startsWith("act-") && (RESTAURANT_MEAL[s.nameEn || ""] === meal || (meal === "dinner" ? /^Reservaci[oó]n para cenar/i : /^Reservaci[oó]n para comer/i).test(s.name)))) continue;
      push(m.date, {
        key: `out-${meal}-${m.date}`,
        time: "",
        title: { breakfast: t("Breakfast", "Desayuno"), lunch: t("Lunch", "Comida"), dinner: t("Dinner", "Cena") }[meal],
        detail: guestVersion ? t("not at the villa", "fuera de la villa") : "fuera de la villa (no se prepara)",
      });
    }
  // Check-in and check-out: in every itinerary (lib/checkInOut.ts)
  {
    // Without flights in the guide, use the transfers the concierge added by hand
    const byHand = (iso: string, re: RegExp) => {
      if (a?.transport === "yes" || (a?.transport === "no" && a.ownMode)) return [];
      return (days.get(iso) || []).filter((x) => !x.off && re.test(x.title) && /traslado|transfer/i.test(x.title)).flatMap((x) => { const mins = parseTime(x.time); return mins === null ? [] : [{ mins, party: `${x.detail} ${x.note || ""}` }]; });
    };
    const lateOk = all.some((s) => s.key === "late-checkout" && s.status === "confirmed");
    const cin = checkInMoment(r, a, byHand(r.checkIn, /llegada|arrival/i));
    const cout = checkOutMoment(r, a, lateOk, byHand(r.checkOut, /salida|departure/i));
    const tbc = t("time to be confirmed", "hora por confirmar");
    push(cin.date, {
      key: "checkin",
      time: cin.time,
      timeLabel: cin.time ? t("estimated", "estimada") : undefined,
      title: "Check-in",
      detail: [
        cin.time ? "" : tbc,
        t("Walkthrough of the villa", "Recorrido por la villa"),
        mr ? "" : t("Welcome with margaritas, lemonade, guacamole and pico de gallo", "Bienvenida con margaritas, limonada, guacamole y pico de gallo"),
        byCar,
        cin.party ? t(`main guest's arrival (${cin.party})`, `llegada del huésped principal (${cin.party})`) : "",
        cin.early ? t(`the villa is ready from ${setup.checkInTime}`, `la villa está lista a partir de las ${setup.checkInTime}`) : "",
      ].filter(Boolean).join(" · "),
    });
    push(cout.date, {
      key: "checkout",
      time: cout.time,
      title: "Check-out",
      detail: [cout.time ? "" : tbc, t("Review of the final bill and walkthrough of the villa with your concierge", "Revisión de la cuenta final y recorrido por la villa con tu concierge"), cout.party ? t(`main guest's departure (${cout.party})`, `salida del huésped principal (${cout.party})`) : ""].filter(Boolean).join(" · "),
    });
  }
  // Own arrival/departure rows: same tidy text
  for (const rows of days.values()) for (const row of rows) if (row.key.endsWith("-own")) { row.time = fixTimes(row.time); row.detail = tidy(row.detail); }

  // (1) People at the villa each day, from the flights (anyone without a transfer counts for the whole stay)
  const groupTotal = (a?.people || []).filter((p) => p.name.trim()).length;
  const arrs = a?.transport === "yes" ? a.arrivals : [];
  const deps = a?.transport === "yes" ? a.departures : [];
  const sumP = (l: { people: number }[]) => l.reduce((n, f) => n + (f.people || 0), 0);
  // Dates of someone who stays part of the trip (given in the group list) count more than the flights
  const partial = (a?.people || []).filter((p) => p.name.trim()).some((p) => (p.from && p.from > r.checkIn) || (p.to && p.to < r.checkOut));
  const occupancy = (iso: string) => {
    if (partial && iso) return (a?.people || []).filter((p) => p.name.trim() && (!p.from || p.from <= iso) && (!p.to || p.to >= iso)).length;
    if (!groupTotal || (!arrs.length && !deps.length) || !iso) return null;
    const base = Math.max(0, groupTotal - sumP(arrs));
    const n = base + sumP(arrs.filter((f) => f.date <= iso)) - sumP(deps.filter((f) => f.date < iso));
    return Math.max(0, Math.min(groupTotal, n));
  };
  const occVaries = (() => {
    if (!groupTotal || (!partial && !arrs.length && !deps.length)) return false;
    const ds = [...days.keys()].filter(Boolean);
    return ds.some((d) => occupancy(d) !== groupTotal);
  })();

  // (2) Allergies and diets, short, on every meal at the villa (internal version)
  const dietShort = (a?.diet || [])
    .filter((x) => x.who || x.tags.length || x.notes.trim())
    .map((x) => {
      const tags = x.tags.map((k) => { const d = DIET_TAGS.find((y) => y.key === k); return d ? (es ? d.es : d.en) : k; });
      const n = x.notes.trim();
      const what = tags.length ? tags.join(", ") : n.length > 60 ? `${n.slice(0, 60).replace(/\s+\S*$/, "").replace(/[\s,.;:-]+$/, "")}…` : n;
      return `${x.who || "?"}: ${what}`;
    })
    .join(" · ");
  const isMeal = (k: string) => /^(breakfast|lunch|dinner)-/.test(k);

  // (5) Transfers close in time on the same day: possibly one shared ride (internal version)
  const sameRide = (l: typeof arrs, x: string, y: string, dep: boolean) => { const f = l.find((k) => k.id === x); return !!f && rideOf(l, f, dep).members.some((m) => m.id === y); };
  const shared = new Map<string, string>();
  const pair = (list: { id: string; date: string; time: string; people: number; party: string; airline: string; flight: string; intl: boolean; private?: boolean }[], prefix: string, gap: number, timeOf: (f: (typeof list)[number]) => number | null) => {
    for (const f of list)
      for (const g of list) {
        if (f.id === g.id || f.date !== g.date) continue;
        if ((prefix === "arr-" ? sameRide(arrs, f.id, g.id, false) : sameRide(deps, f.id, g.id, true))) continue; // the guest already chose one vehicle
        const x = timeOf(f), y = timeOf(g);
        if (x === null || y === null || Math.abs(x - y) > gap) continue;
        const together = f.people + g.people;
        const fits = VEHICLES.find((v) => together <= v.seats);
        const note = `Posible traslado compartido con ${g.party || "otro grupo"} (${g.private ? "vuelo privado" : `${g.airline} ${g.flight}`.trim()}, ${fixTimes(g.time)}) · juntos ${together} ${together === 1 ? "persona" : "personas"}${fits ? ` · cabe en ${fits.name}` : ""}`;
        shared.set(`${prefix}${f.id}`, shared.has(`${prefix}${f.id}`) ? `${shared.get(`${prefix}${f.id}`)} · ${note}` : note);
      }
  };
  if (!guestVersion) {
    pair(arrs, "arr-", 45, (f) => parseTime(f.time));
    pair(deps, "dep-", 45, (f) => parseTime((!f.private && pickupFor(f.time, f.intl)) || f.time));
  }

  // (6) The guest's questions and extra requests, highlighted (internal version)
  const isNote = (seg: string) => /^(nota|note): /i.test(seg);
  const isAsk = (seg: string) => isNote(seg) || /\?/.test(seg) || /\b(plus|also|please|arrange|need|por favor|favor de|además|también|necesit)/i.test(seg);
  const DetailText = ({ text }: { text: string }) => {
    if (guestVersion) return <>{text}</>;
    const segs = text.split(" · ");
    return (
      <>
        {segs.map((seg, i) => (
          <React.Fragment key={i}>
            {i > 0 && " · "}
            {isAsk(seg) ? <span className="rounded-sm bg-[#FBEBD3] px-1 font-semibold text-[#8A4B12]">{isNote(seg) ? "Nota del huésped: " : /\?/.test(seg) ? "Pregunta del huésped: " : "Pedido del huésped: "}{seg.replace(/^(nota|note): /i, "")}</span> : seg}
          </React.Fragment>
        ))}
      </>
    );
  };

  // By time; an arrival without a time still goes first on its day
  // Meals out have no time: they go where the meal would be
  const outAt = (key: string) => (key.startsWith("out-") ? { breakfast: 540, lunch: 840, dinner: 1170 }[key.split("-")[1]] ?? null : null);
  const order = (row: Row) => parseTime(row.time) ?? outAt(row.key) ?? (row.key === "checkin" ? -0.5 : row.key === "checkout" ? 1999 : null) ?? (row.key.startsWith("arrival-own") || row.key.startsWith("arr-") ? -1 : 2000);
  const dayList = [...days.entries()]
    .sort(([x], [y]) => (x || "9999").localeCompare(y || "9999"))
    .map(([iso, rows]) => [iso, rows.sort((p, q) => order(p) - order(q))] as const);
  // All transportation services together, in date and time order (also shown day by day)
  const isTransfer = (key: string, title: string) => /^(arr|dep)-/.test(key) || (!/^(breakfast|lunch|dinner|cart|act|cel)-/.test(key) && /traslado|transfer|transporte|transportation|shuttle/i.test(title));
  const transfers = dayList.flatMap(([iso, rows]) => rows.filter((row) => isTransfer(row.key, row.title)).map((row) => ({ iso, row })));
  const shortDay = (iso: string) =>
    iso ? capDates(new Date(`${iso}T12:00:00`).toLocaleDateString(es ? "es-MX" : "en-US", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "")) : t("Date TBC", "Fecha por confirmar");
  const dayTitle = (iso: string) => {
    if (!iso) return t("Date to be confirmed", "Fecha por confirmar");
    const d = new Date(`${iso}T12:00:00`).toLocaleDateString(es ? "es-MX" : "en-US", { weekday: "long", day: "numeric", month: "long" });
    const tag = iso === r.checkIn ? t(" · Arrival", " · Llegada") : iso === r.checkOut ? t(" · Departure", " · Salida") : "";
    return capDates(d) + tag;
  };

  // ── Group and needs ─────────────────────────────────────────────────────
  const counts = a ? groupCounts(a.people) : null;
  const people = (a?.people || []).filter((p) => p.name.trim());
  const diet = (a?.diet || []).map((x) => {
    const tags = x.tags.map((k) => { const d = DIET_TAGS.find((y) => y.key === k); return d ? (es ? d.es : d.en) : k; });
    return `${x.who || "?"}: ${[...tags, x.notes].filter(Boolean).join(", ")}`;
  });
  const babyText = [
    ...(a?.babyItems || []).map((k) => { const b = BABY_ITEMS.find((x) => x.key === k); return b ? (es ? b.es : b.en) : k; }),
    ...(a?.babyNotes?.trim() ? [a.babyNotes.trim()] : []),
  ];

  const H = ({ children }: { children: React.ReactNode }) => (
    <p className="m-0 mb-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-bt-gold-text">{children}</p>
  );
  const juice = juiceText(a?.juice, es);
  const special = specialBreakfast(r, a);
  // House Notes: who to call at night. Our villas: Andrés; other properties: their own contact
  // (this rental's, or the one last saved for the property), and no line when there is none.
  const ownContact = mr ? (setup.emergencyPhone ? setup : (await loadVillaSetup(r.villa))?.setup) : null;
  const emergency = !mr ? EMERGENCY_CONTACT : ownContact?.emergencyPhone ? { name: ownContact.emergencyName || "", phone: ownContact.emergencyPhone } : null;
  const back = `/concierge/${encodeURIComponent(id)}`;
  const updated = capDates(
    new Date().toLocaleString(es ? "es-MX" : "en-US", { timeZone: "America/Bahia_Banderas", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
  ).replace(/\./g, "").replace(/\s?a\s?m\b/i, " am").replace(/\s?p\s?m\b/i, " pm");

  return (
    <>
      <PanelTop email={session.email} back={{ href: back, label: "Volver a la renta" }} />
      <div className="mx-auto max-w-[860px] px-5 pb-16 pt-8 print:max-w-none print:p-0">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap gap-2 text-[13px]">
            <Link href={`${back}/itinerario`} className={`px-3 py-2 no-underline ${!guestVersion ? "bg-bt-navy text-white" : "border border-bt-sand-dark text-bt-navy"}`}>Versión interna</Link>
            <Link href={`${back}/itinerario?v=huesped`} className={`px-3 py-2 no-underline ${guestVersion ? "bg-bt-navy text-white" : "border border-bt-sand-dark text-bt-navy"}`}>
              Versión para el huésped ({guestLang ? "español" : "inglés"})
            </Link>
          </div>
          <PrintButton label="Imprimir / PDF" />
        </div>

        <div className="border border-bt-sand bg-white text-[12px] leading-snug [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:border-0">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-bt-navy px-5 py-3 text-white">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mr ? "/email/mr-sig-logo.png" : "/email/bt-sig-logo.png"} alt={mr ? "Mexican Reserve" : "Beyond Traveling"} className="h-[38px] w-auto" />
              <div className="border-l border-white/25 pl-4">
                <p className="m-0 font-serif text-[19px] leading-tight">{guestVersion ? t("Your Itinerary", "Tu Itinerario") : "Itinerario de la renta"}</p>
                <p className="m-0 text-[9.5px] font-semibold tracking-[0.2em] text-bt-gold-light">
                  {mr ? "BEYOND TRAVELING CONCIERGE" : "CONCIERGE"}
                  {!guestVersion && " · USO INTERNO"}
                </p>
              </div>
            </div>
            <p className="m-0 text-right text-[11px] leading-snug text-bt-mist">
              {capDates(fmtDate(r.checkIn, es, true))} → {capDates(fmtDate(r.checkOut, es, true))}
              <br />
              {nights(r.checkIn, r.checkOut)} {t("nights", "noches")} · Check-in {setup.checkInTime} · Check-out {setup.checkOutTime}
              <br />
              <span className="text-[10px] text-bt-gold-light">{t("Updated", "Actualizado")}: {updated}</span>
            </p>
          </div>

          {/* Stay and group */}
          <div className="border-b border-bt-sand px-5 py-2.5">
            <p className="m-0">
              <span className="font-serif text-[17px] text-bt-navy">{guest}</span>
              <span className="text-bt-charcoal-light"> · {r.villa}</span>
            </p>
            {!guestVersion && (
              <p className="m-0 text-[11px] text-bt-charcoal-light">
                {[r.id.startsWith("booking-") ? r.id.slice(8) : "", a?.main.phone || r.phone, a?.main.email || r.email, a?.main.address || ""].filter(Boolean).join(" · ")}
              </p>
            )}
            {people.length > 0 && (
              <div className="mt-1.5">
                <b className="text-bt-navy">{t("Group", "Grupo")} ({counts?.total}):</b>
                {/* Names top to bottom in 3 columns; numbers, names and ages each line up */}
                <div className="mt-0.5 grid grid-cols-3 gap-x-6 text-[11.5px]">
                  {[0, 1, 2].map((c) => {
                    const per = Math.ceil(people.length / 3);
                    const col = people.slice(c * per, c * per + per);
                    return (
                      <div key={c} className="grid grid-cols-[auto_auto_1fr] content-start gap-x-1.5">
                        {col.map((p, i) => (
                          <React.Fragment key={i}>
                            <span className="py-[1px] text-right tabular-nums text-bt-charcoal-light">{c * per + i + 1}.</span>
                            <span className="py-[1px]">{p.name}{(p.from && p.from > r.checkIn) || (p.to && p.to < r.checkOut) ? <span className="block text-[10.5px] text-bt-gold-text">{capDates(personDates(p, es))}</span> : null}</span>
                            <span className="py-[1px] tabular-nums text-bt-charcoal-light">{p.age ? `(${p.age})` : ""}</span>
                          </React.Fragment>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {guestVersion && (
              <p className="m-0 mt-1">
                <b className="text-bt-navy">{t("Your concierge", "Tu concierge")}:</b> WhatsApp{" "}
                <a href={`https://wa.me/${GROCERY_WHATSAPP}`} className="text-bt-navy underline underline-offset-2">{waPretty(GROCERY_WHATSAPP)}</a> ·{" "}
                <a href={`mailto:${GROCERY_EMAIL}`} className="text-bt-navy underline underline-offset-2">{GROCERY_EMAIL}</a>
              </p>
            )}
          </div>

          {/* For the whole stay + special needs */}
          {(stay.length > 0 || diet.length > 0 || babyText.length > 0) && (
            <div className="grid gap-x-8 gap-y-3 border-b border-bt-sand px-5 py-2.5 sm:grid-cols-2 print:grid-cols-2">
              {stay.length > 0 && (
                <div>
                  <H>{t("For your stay", "Para toda la estancia")}</H>
                  {stay.map((s) => (
                    <div key={s._key} className="py-[2px] text-[11px]">
                      <span>
                        <b className="font-semibold text-bt-navy">{pick(s, "name")}</b>
                        {pick(s, "detail") && <span className="text-bt-charcoal-light"> · {tidy(pick(s, "detail"))}</span>}
                        {!guestVersion && s.notes && <span className="italic text-[#6B4A12]"> · {s.notes}</span>}
                        {!includedInRent(s) && <span className="ml-2 inline-block align-[1px]"><Pill s={s.status} /></span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {(diet.length > 0 || babyText.length > 0) && (
                <div>
                  <H>{t("Special needs", "Necesidades especiales")}</H>
                  {diet.length > 0 && <p className="m-0 py-[2px] text-[11px]"><b className="font-semibold text-[#8A4B12]">{t("Allergies & diet", "Alergias y dieta")}:</b> {diet.join(" · ")}</p>}
                  {babyText.length > 0 && <p className="m-0 py-[2px] text-[11px]"><b className="font-semibold text-bt-navy">{t("Baby items", "Artículos para bebé")}:</b> {babyText.join(" · ")}</p>}
                </div>
              )}
            </div>
          )}

          {/* Transportation: every transfer in one list */}
          {transfers.length > 0 && (
            <div className="break-inside-avoid border-b border-bt-sand px-5 py-2.5">
              <H>{t("Transportation", "Traslados")}</H>
              {transfers.map(({ iso, row }) => (
                <div key={`t-${row.key}`} className="grid grid-cols-[78px_64px_1fr_auto] items-start gap-x-2 border-b border-bt-sand/70 py-[3px] text-[11px] last:border-0">
                  <span className="whitespace-nowrap font-semibold leading-tight text-bt-navy">{shortDay(iso)}</span>
                  <span className="whitespace-nowrap tabular-nums leading-tight text-bt-charcoal-light">
                    {row.time}
                    {row.timeLabel && <span className="block text-[8.5px] uppercase tracking-[0.08em]">{row.timeLabel}</span>}
                  </span>
                  <span>
                    <b className={`font-semibold ${row.off ? "text-bt-charcoal-light line-through" : "text-bt-navy"}`}>{row.title}</b>
                    {row.detail && <span className="text-bt-charcoal-light"> · <DetailText text={row.detail} /></span>}
                    {!guestVersion && row.note && <span className="italic text-[#6B4A12]"> · {row.note}</span>}
                    {shared.has(row.key) && !row.off && <span className="block text-[10px] font-semibold text-[#1F6B3A]">↔ {shared.get(row.key)}</span>}
                  </span>
                  {row.status ? <Pill s={row.status} /> : <span />}
                </div>
              ))}
            </div>
          )}

          {/* Day by day */}
          <div className="px-5 py-2.5">
            <H>{t("Day by day", "Día por día")}</H>
            {dayList.length === 0 && <p className="m-0 text-bt-charcoal-light">{t("No activities yet.", "Aún no hay actividades.")}</p>}
            {special && (
              <p className="m-0 mb-2 border-l-2 border-bt-gold bg-[#FBEBD3]/60 px-3 py-1.5 text-[11px]">
                <b className="text-[#8A4B12]">{t("Special breakfast, every morning", "Desayuno especial, todas las mañanas")}:</b> {special}
              </p>
            )}
            {!special && all.some((x) => x.key.startsWith("breakfast-") && setup.kitchen !== "chef") && (
              <p className="m-0 mb-1.5 text-[10.5px] text-bt-charcoal-light">
                {t(`Breakfasts always include fruit, ${juice || "juice"}, coffee, granola and yogurt.`, `Los desayunos siempre incluyen fruta, ${juice || "jugo"}, café, granola y yogurt.`)}
                {!guestVersion && !juice && <span className="font-semibold text-[#8A4B12]"> Jugo por definir con el huésped: naranja o verde.</span>}
                {!guestVersion && occVaries && " Las personas en la villa de cada día se calculan con los vuelos."}
              </p>
            )}
            {guestVersion && (
              <p className="m-0 mb-1.5 text-[10.5px] text-bt-charcoal-light">{t("Items marked ✓ are confirmed; your concierge is arranging the rest.", "Lo marcado con ✓ está confirmado; tu concierge está gestionando lo demás.")}</p>
            )}
            {/* One day below the other, in date order */}
            <div>
            {dayList.map(([iso, rows]) => (
              <div key={iso || "tbd"} className="mb-3 break-inside-avoid">
                <p className="m-0 flex items-baseline justify-between gap-3 border-b border-bt-navy/70 pb-0.5">
                  <span className="font-serif text-[13.5px] text-bt-navy">{dayTitle(iso)}</span>
                  {!guestVersion && occVaries && occupancy(iso) !== null && (
                    <span className="whitespace-nowrap text-[10px] font-semibold text-bt-charcoal-light">
                      {t("At the villa", "En la villa")}: {occupancy(iso)} {occupancy(iso) === 1 ? t("person", "persona") : t("people", "personas")}
                    </span>
                  )}
                </p>
                {rows.map((row) => (
                  <div key={row.key} className="grid grid-cols-[64px_1fr_auto] items-start gap-x-2 border-b border-bt-sand/70 py-[3px] text-[11px] last:border-0">
                    <span className="whitespace-nowrap tabular-nums leading-tight text-bt-charcoal-light">
                      {row.time}
                      {row.timeLabel && <span className="block text-[8.5px] uppercase tracking-[0.08em]">{row.timeLabel}</span>}
                    </span>
                    <span>
                      <b className={`font-semibold ${row.off ? "text-bt-charcoal-light line-through" : "text-bt-navy"}`}>{row.title}</b>
                      {row.detail && <span className="text-bt-charcoal-light"> · <DetailText text={row.detail} /></span>}
                      {!guestVersion && row.note && <span className="italic text-[#6B4A12]"> · {row.note}</span>}
                      {!guestVersion && dietShort && isMeal(row.key) && !row.off && (
                        <span className="block text-[10px] font-semibold text-[#8A4B12]">⚠ {dietShort}</span>
                      )}
                      {shared.has(row.key) && !row.off && <span className="block text-[10px] font-semibold text-[#1F6B3A]">↔ {shared.get(row.key)}</span>}
                    </span>
                    {row.status ? <Pill s={row.status} /> : <span />}
                  </div>
                ))}
              </div>
            ))}
            </div>
          </div>

          {/* Internal only: notes */}
          {!guestVersion && (a?.notes?.trim() || r.generalNotes.trim()) && (
            <div className="grid gap-x-8 gap-y-3 border-t border-bt-sand px-5 py-2.5 sm:grid-cols-2 print:grid-cols-2">
              {a?.notes?.trim() && (
                <div>
                  <H>Notas del huésped</H>
                  <p className="m-0 whitespace-pre-wrap text-[11px]">{a.notes.trim()}</p>
                </div>
              )}
              {r.generalNotes.trim() && (
                <div>
                  <H>Notas del concierge</H>
                  <p className="m-0 whitespace-pre-wrap text-[11px]">{r.generalNotes.trim()}</p>
                </div>
              )}
            </div>
          )}

          {guestVersion && (
            <p className="m-0 border-t border-bt-sand px-5 py-2 text-[11px] text-bt-charcoal-light">
              {t(
                "We'll let you know as soon as each item is confirmed. Any changes? Just message your concierge.",
                "Te avisaremos en cuanto cada cosa esté confirmada. ¿Algún cambio? Solo escríbele a tu concierge."
              )}
            </p>
          )}
          {/* House notes: at the end of every itinerary */}
          <div className="break-inside-avoid border-t border-bt-sand bg-bt-cream px-5 py-3">
            <H>{t("House Notes", "Notas de la casa")}</H>
            <ul className="m-0 list-disc pl-4 text-[11px] marker:text-bt-gold">
              {houseNotes(mr, emergency).map((x) => (
                <li key={x.en} className={`py-[2px] ${x.strong ? "font-semibold text-bt-navy" : ""}`}>{t(x.en, x.es)}
                  {x.call && emergency && <> <a href={`tel:${emergency.phone.replace(/[^\d+]/g, "")}`} className="whitespace-nowrap font-semibold text-bt-navy underline underline-offset-2">{[emergency.name, emergency.phone].filter(Boolean).join(" ")}</a>.</>}
                </li>
              ))}
            </ul>
          </div>
          <p className="m-0 border-t border-bt-sand px-5 py-2 text-center text-[10px] text-bt-charcoal-light">
            Beyond Traveling Concierge · Punta Mita, Nayarit · concierge@beyondtravelingmx.com
          </p>
        </div>
      </div>
    </>
  );
}
