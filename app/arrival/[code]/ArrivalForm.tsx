"use client";

// Guest arrival form — replaces the Adobe Sign arrival guide.
// Step by step, phone-first, English or Spanish (tú). Progress is kept on the
// guest's device; "Confirm" saves the answers on the reservation.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { isEsPath } from "@/lib/locale";
import {
  ACCESS_FEE,
  CELEBRATION_EXTRAS,
  CELEBRATION_KINDS,
  TIMES_OF_DAY,
  celebrationTitle,
  slotTime,
  DIET_TAGS,
  BABY_ITEMS,
  BABY_MAX_AGE,
  GOLF_CARTS,
  carArrivalWindow,
  cartSuggestion,
  BREAKFAST_EARLIEST,
  GROCERY_FEE,
  MEAL_PREP,
  VAT_PCT,
  VEHICLES,
  accessFeeUsd,
  addDays,
  blankAnswers,
  datesBetween,
  fmtDate,
  groupCounts,
  mxn,
  pickupFor,
  parseTime,
  rid,
  villaArrivalWindow,
  vehicleName,
  NOTE_MAX,
  cleanNote,
  noteText,
  needsJuice,
  specialBreakfast,
  BREAKFAST_REQUEST_MAX,
  openDishes,
  lateCheckoutAfter,
  seasonFor,
  summarize,
  itinerary,
  vehicleFor,
  fitRides,
  leadOf,
  rideOf,
  rideWaits,
  SHARE_CLOSE,
  shareOptions,
  sharedText,
  waitText,
  MAX_DISHES,
  normalizeAnswers,
  setupOf,
  mealIncluded,
  mealsOut,
  peopleAt,
  personDates,
  fewText,
  RESTAURANT_MEAL,
  mealOffered,
  cartSeats,
  includedCartsText,
  pendingItems,
  pendingDeadline,
  guideCloseDate,
  guideClosed,
  openFor,
  onlySections,
  GUIDE_SECTIONS,
  highDemandOf,
  type ActivityRequest,
  type ArrivalAnswers,
  type Celebration,
  type DishPick,
  type MealDay,
  type Flight,
  type OwnFlight,
  type Reservation,
} from "@/lib/arrival";
import Image from "next/image";
import { servicesFromAnswers } from "@/lib/conciergeServices";
import { mainGuestOf } from "@/lib/checkInOut";
import { DISH_CHOICES, JUICES, choicesText, chosenName, juiceText, openChoices } from "@/lib/dishChoices";
import "@/app/properties/villa.css";
import "@/app/groceries/groceries.css";
import { GROCERY_DEADLINE_DAYS, MAX_GROCERY_FAMILIES, type GroceryFamilyView } from "@/lib/groceryList";
import "./arrival.css";

export type Option = {
  value: string;
  label: string;
  group?: string;
  img?: string;
  desc?: string;
  course?: "main" | "starter" | "salad" | "dessert" | "kids";
  /** Spanish name / section / description (menu dishes); value stays the English name */
  labelEs?: string;
  groupEs?: string;
  descEs?: string;
};

type L10n = { en: string; es: string };
export type DiscoverActivity = { slug: string; title: L10n; image: string; desc?: L10n; options: L10n[] };
export type DiscoverCategoryLite = { slug: string; title: L10n; image: string; activities: DiscoverActivity[] };

export type MenuOptions = {
  savory: Option[];
  sweet: Option[];
  lunch: Option[];
  dinner: Option[];
  discover: DiscoverCategoryLite[];
  /** Ideas with no booking needed (beach clubs, events…), linked to Discover Punta Mita. */
  onYourOwn: { title: L10n; href: string }[];
};

/** Quick reservations that aren't Discover activities. */
const RESERVATIONS: { key: string; en: string; es: string }[] = [
  { key: "Dinner reservation", en: "Dinner reservation", es: "Reservación para cenar" },
  { key: "Lunch reservation", en: "Lunch reservation", es: "Reservación para comer" },
  { key: "Tee time", en: "Tee time", es: "Horario de golf" },
  { key: "Tennis / padel / pickleball court", en: "Tennis / padel / pickleball court", es: "Cancha de tenis / pádel / pickleball" },
];
const RES_IMG: Record<string, string> = {
  "Dinner reservation": "/discover-punta-mita/activities/res-dinner.jpg",
  "Lunch reservation": "/discover-punta-mita/activities/res-lunch.jpg",
  "Tee time": "/discover-punta-mita/activities/res-tee-time.jpg",
  "Tennis / padel / pickleball court": "/discover-punta-mita/activities/res-court.jpg",
};

const RES_DESC: Record<string, L10n> = {
  "Dinner reservation": { en: "We'll book a table at the restaurant you choose.", es: "Reservamos mesa en el restaurante que elijas." },
  "Lunch reservation": { en: "We'll book a table for lunch at the restaurant or beach club you choose.", es: "Reservamos mesa para comer en el restaurante o club de playa que elijas." },
  "Tee time": { en: "A tee time at Punta Mita's golf courses.", es: "Un horario de salida en los campos de golf de Punta Mita." },
  "Tennis / padel / pickleball court": { en: "A court at the Punta Mita sports facilities.", es: "Una cancha en las instalaciones deportivas de Punta Mita." },
};

const TIMES = (() => {
  const out: Option[] = [];
  for (let m = 6 * 60; m <= 23 * 60; m += 15) {
    const h = Math.floor(m / 60), mm = m % 60;
    const label = `${((h + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
    out.push({ value: label, label });
  }
  return out;
})();
/** Times offered for each kind of reservation (lunch 12:00–5:00 pm, dinner 5:00–10:30 pm). A time saved before stays in the list. */
const timesFor = (activity: string, current = "") => {
  const meal = RESTAURANT_MEAL[activity];
  const list = meal === "dinner" ? TIMES.slice(44, 67) : meal === "lunch" ? TIMES.slice(24, 45) : TIMES;
  return current && !list.some((o) => o.value === current) ? [...TIMES.filter((o) => o.value === current), ...list] : list;
};

// ── An optional note for the chef about one day (chef villas) ─────────────
function DayNote({ label, value, placeholder, onChange }: { label: string; value: string; placeholder: string; onChange: (v: string) => void }) {
  return (
    <div className="arr-daynote">
      <span className="iq-label">{label}</span>
      <input className="iq-input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** Where the group has a meal included in the rent: at the villa, or not that day (then no dishes are asked for). */
function MealWhere({ title, on, out, onPick, t, breakfast = false }: { title: string; on: boolean; out: boolean; onPick: (atVilla: boolean) => void; t: (en: string, es: string) => string; breakfast?: boolean }) {
  return (
    <div role="group" aria-label={title}>
      <p className="arr-who-title" style={{ margin: "0 0 8px" }}>{title}</p>
      <div className="arr-chips">
        <button type="button" aria-pressed={on} className={`arr-chip${on ? " is-on" : ""}`} style={{ minHeight: 44 }} onClick={() => onPick(true)}>{t("At the villa", "En la villa")}</button>
        <button type="button" aria-pressed={!on && out} className={`arr-chip${!on && out ? " is-on" : ""}`} style={{ minHeight: 44 }} onClick={() => onPick(false)}>
          {breakfast ? t("No breakfast this day", "Este día no desayunamos aquí") : t("Eating out / not needed", "Comemos fuera / no la necesitamos")}
        </button>
      </div>
    </div>
  );
}

/** A short note in its own box: transfers and each day's meals. */
function NoteBox({ label, value, placeholder, onChange, line = false }: { label: string; value?: string; placeholder: string; onChange: (v: string | undefined) => void; line?: boolean }) {
  return (
    <label className={`arr-notebox${line ? " has-line" : ""}`}>
      <span className="iq-label">{label}</span>
      <textarea className="iq-input" rows={2} maxLength={NOTE_MAX} value={value || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value || undefined)} />
    </label>
  );
}

// ── A dropdown in the site's own style (same as the villa pages) ──────────
function Picker({
  value,
  options,
  placeholder,
  onChange,
  label,
}: {
  value: string;
  options: Option[];
  placeholder: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  const current = options.find((o) => o.value === value);
  let lastGroup = "";
  return (
    <div className="iq-field" ref={ref}>
      {label && <span className="iq-label">{label}</span>}
      <button
        type="button"
        className={`iq-dd-trigger${open ? " is-open" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className={`iq-dd-val${current ? "" : " ph"}`}>{current?.label || placeholder}</span>
        <svg className="iq-dd-arrow" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className="iq-dd-panel gro-options arr-scroll" role="listbox">
          {options.map((o) => {
            const head = o.group && o.group !== lastGroup ? o.group : "";
            lastGroup = o.group || lastGroup;
            return (
              <React.Fragment key={o.value}>
                {head && <div className="arr-group">{head}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  className={`iq-opt${o.value === value ? " is-selected" : ""}`}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  {o.label}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Counter({ value, onChange, min = 0, max, label, sub }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; sub?: string }) {
  return (
    <div className="g-row arr-counter">
      <div className="g-info">
        <div className="g-type">{label}</div>
        {sub && <div className="g-age">{sub}</div>}
      </div>
      <div className="g-counter">
        <button className="ctr-btn" type="button" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} aria-label={`${label} −1`}>&#8722;</button>
        <span className="ctr-val">{value}</span>
        <button className="ctr-btn" type="button" disabled={max !== undefined && value >= max} onClick={() => onChange(max !== undefined ? Math.min(max, value + 1) : value + 1)} aria-label={`${label} +1`}>+</button>
      </div>
    </div>
  );
}

function YesNo({ value, onChange, yes, no }: { value: string; onChange: (v: "yes" | "no") => void; yes: string; no: string }) {
  return (
    <div className="arr-yesno" role="radiogroup">
      {(["yes", "no"] as const).map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={`arr-choice${value === k ? " is-on" : ""}`} onClick={() => onChange(k)}>
          {k === "yes" ? yes : no}
        </button>
      ))}
    </div>
  );
}

// ── Dishes: photo grid, up to MAX_DISHES of each kind, who eats what ─────
type DishSection = {
  key: string;
  label: string;
  options: Option[];
  /** null = no limit (starters & salads) */
  limit: number | null;
  /** Shown when the guest tries to pick one more than the limit */
  full: string;
  /** Subheadings by menu group (lunch / dinner) */
  grouped?: boolean;
  /** Ask how many people have each dish when 2 are chosen (not for shared plates like starters) */
  counts?: boolean;
};

/**
 * Keeps a meal's dishes within the rules: at most `limit` of each kind (extra ones from
 * older saved answers are dropped), and each person counted on only one dish of a kind.
 */
function fitPicks(list: DishPick[], secs: DishSection[], group: { adults: number; children: number }): DishPick[] {
  let changed = false;
  let out = list.map((p) => ({ ...p }));
  for (const sec of secs) {
    if (sec.limit === null) continue;
    const inSec = out.filter((p) => sec.options.some((o) => o.value === p.dish));
    if (inSec.length > sec.limit) {
      const drop = new Set(inSec.slice(sec.limit).map((p) => p.dish));
      out = out.filter((p) => !drop.has(p.dish));
      changed = true;
    }
    if (sec.counts === false) continue;
    let ad = group.adults, ch = group.children;
    for (const p of out) {
      if (!sec.options.some((o) => o.value === p.dish)) continue;
      const a = Math.min(p.adults, Math.max(0, ad)), c = Math.min(p.children, Math.max(0, ch));
      if (a !== p.adults || c !== p.children) { p.adults = a; p.children = c; changed = true; }
      ad -= a; ch -= c;
    }
  }
  return changed ? out : list;
}

function DishInfo({ o, on, onToggle, onClose, t }: { o: Option; on: boolean; onToggle: () => void; onClose: () => void; t: (en: string, es: string) => string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="arr-modal" role="dialog" aria-modal="true" aria-label={t(o.label, o.labelEs || o.label)} onClick={onClose}>
      <div className="arr-modal-box" onClick={(e) => e.stopPropagation()}>
        {o.img && (
          <span className="arr-modal-img">
            <Image src={o.img} alt="" fill sizes="(min-width: 640px) 520px, 100vw" className="object-cover" />
          </span>
        )}
        <div className="arr-modal-body">
          {o.group && <p className="arr-modal-group">{t(o.group, o.groupEs || o.group)}</p>}
          <p className="arr-modal-title">{t(o.label, o.labelEs || o.label)}</p>
          {o.desc && <p className="arr-modal-desc">{t(o.desc, o.descEs || o.desc)}</p>}
          <div className="arr-modal-actions">
            <button type="button" className="arr-choice is-on" onClick={() => { onToggle(); onClose(); }}>
              {on ? t("Remove this dish", "Quitar este platillo") : t("Choose this dish", "Elegir este platillo")}
            </button>
            <button type="button" className="arr-choice" onClick={onClose}>{t("Close", "Cerrar")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DishGrid({
  sections,
  picks,
  onChange,
  group,
  t,
  part = false,
}: {
  sections: DishSection[];
  picks: DishPick[];
  onChange: (p: DishPick[]) => void;
  group: { adults: number; children: number };
  t: (en: string, es: string) => string;
  /** Not everyone is at the villa that day (someone stays part of the trip) */
  part?: boolean;
}) {
  // "Only 2 dishes" message: a toast at the bottom, so it's seen wherever the guest tapped
  const [full, setFull] = useState("");
  const [info, setInfo] = useState<Option | null>(null);
  useEffect(() => {
    if (!full) return;
    const id = setTimeout(() => setFull(""), 8000);
    return () => clearTimeout(id);
  }, [full]);
  const sectionOf = (dish: string) => sections.find((s) => s.options.some((o) => o.value === dish));
  const nameOf = (dish: string) => {
    const o = sections.flatMap((s) => s.options).find((x) => x.value === dish);
    return o ? t(o.label, o.labelEs || o.label) : dish;
  };

  const toggle = (sec: DishSection, value: string) => {
    if (picks.some((p) => p.dish === value)) {
      let next = picks.filter((p) => p.dish !== value);
      // Back to one dish of this kind: everyone has it, counts no longer needed
      const left = next.filter((p) => sectionOf(p.dish)?.key === sec.key);
      if (left.length === 1) next = next.map((p) => (p.dish === left[0].dish ? { ...p, adults: 0, children: 0 } : p));
      setFull("");
      onChange(next);
      return;
    }
    const inSec = picks.filter((p) => sectionOf(p.dish)?.key === sec.key).length;
    if (sec.limit !== null && inSec >= sec.limit) {
      setFull(sec.full);
      return;
    }
    // One guest can only have one dish of a kind
    const size = group.adults + group.children;
    if (sec.limit !== null && sec.counts !== false && size > 0 && inSec >= size) {
      setFull(t("With one guest, please choose just one dish of each kind. Tap the chosen dish to swap it.", "Con un solo huésped, elige un platillo de cada tipo. Toca el platillo elegido para cambiarlo."));
      return;
    }
    setFull("");
    onChange([...picks, { dish: value, adults: 0, children: 0 }]);
  };

  /** People of this type not yet counted on the other dishes of the same kind */
  const leftFor = (dish: string, k: "adults" | "children") => {
    const key = sectionOf(dish)?.key;
    const others = picks.filter((p) => p.dish !== dish && sectionOf(p.dish)?.key === key).reduce((sum, p) => sum + p[k], 0);
    return Math.max(0, group[k] - others);
  };
  const setCount = (dish: string, k: "adults" | "children", n: number) =>
    onChange(picks.map((p) => (p.dish === dish ? { ...p, [k]: Math.max(0, Math.min(n, leftFor(dish, k))) } : p)));

  const setNote = (dish: string, v: string) => onChange(picks.map((p) => (p.dish === dish ? { ...p, note: v || undefined } : p)));
  // Two or more options of a kind (eggs AND chicken): the note asks how many people want each
  const several = (p: DishPick) => (DISH_CHOICES[p.dish]?.groups || []).find((x) => (p.choices?.[x.key] || []).length > 1);
  const splitExample = (p: DishPick) => {
    const two = several(p)!.options.filter((y) => (p.choices?.[several(p)!.key] || []).includes(y.key)).slice(0, 2);
    return t(`e.g. ${two[0].en} for 4, ${two[1].en} for 2`, `ej. ${two[0].es} para 4, ${two[1].es} para 2`);
  };
  const noteLabel = (p: DishPick) => (
    <p className="arr-dishnote-label">
      {several(p) ? t("How many people want each option? You can also personalize it.", "¿Cuántas personas quieren cada opción? También puedes personalizarlo.") : t("Personalize it (optional)", "Personalízalo (opcional)")}
    </p>
  );
  const dishNote = (p: DishPick) => (
    <input
      key={several(p) ? splitExample(p) : "note"} // new element when the example changes (the site's translator keeps the first placeholder it saw)
      className="iq-input arr-dishnote"
      maxLength={NOTE_MAX}
      value={p.note || ""}
      aria-label={t(`Note for ${p.dish}`, `Nota para ${nameOf(p.dish)}`)}
      placeholder={several(p) ? splitExample(p) : /sweet|dessert/i.test(sectionOf(p.dish)?.key || "") ? t("e.g. less sugar, fruit on the side…", "ej. con menos azúcar, fruta aparte…") : t("e.g. add bacon, beans and tortillas on the side…", "ej. con tocino, frijoles y tortillas aparte…")}
      onChange={(e) => setNote(p.dish, e.target.value)}
    />
  );

  // Dishes with something to choose ("with eggs or chicken"): one or more options per group
  const dishChoices = (p: DishPick) => {
    const groups = DISH_CHOICES[p.dish]?.groups;
    if (!groups) return null;
    const open = openChoices(p);
    return (
      <div className="arr-opts">
        {groups.map((x) => (
          <div key={x.key} role="group" aria-label={`${nameOf(p.dish)}: ${t(x.label.en, x.label.es)}`}>
            <p className="arr-opts-label">
              {t(x.label.en, x.label.es)}
              <span className={open.includes(x) ? "is-open" : ""}>{open.includes(x) ? t("Choose at least one", "Elige al menos una opción") : "✓"}</span>
            </p>
            <div className="arr-chips">
              {x.options.map((y) => {
                const cur = p.choices?.[x.key] || [];
                const on = cur.includes(y.key);
                const label = t(y.en, y.es);
                return (
                  <button
                    key={y.key}
                    type="button"
                    aria-pressed={on}
                    className={`arr-chip${on ? " is-on" : ""}`}
                    onClick={() => onChange(picks.map((q) => (q.dish === p.dish ? { ...q, choices: { ...q.choices, [x.key]: on ? cur.filter((k) => k !== y.key) : [...cur, y.key] } } : q)))}
                  >
                    {label.charAt(0).toUpperCase() + label.slice(1)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const card = (sec: DishSection, o: Option) => {
    const picked = picks.find((p) => p.dish === o.value);
    const on = !!picked;
    return (
      <React.Fragment key={o.value}>
      <div className={`arr-dish-card${on ? " is-on" : ""}`}>
        <button type="button" aria-pressed={on} className="arr-dish-pick" onClick={() => toggle(sec, o.value)}>
          {o.img && (
            <span className="arr-dish-img">
              <Image src={o.img} alt="" fill sizes="(min-width: 768px) 180px, 45vw" className="object-cover" />
            </span>
          )}
          <span className="arr-dish-name">{t(o.label, o.labelEs || o.label)}</span>
        </button>
        {on && <span className="arr-dish-check" aria-hidden="true">✓</span>}
        {o.desc && (
          <button type="button" className="arr-dish-info" onClick={() => setInfo(o)} aria-label={t(`About ${o.label}`, `Acerca de ${o.labelEs || o.label}`)}>
            i
          </button>
        )}
      </div>
      {/* Options and note of the chosen dish, right under its row (the grid fills the gaps with the next dishes) */}
      {picked && (
        <div className="arr-dish-more">
          <p className="arr-who-name">{nameOf(picked.dish)}</p>
          {dishChoices(picked)}
          {noteLabel(picked)}
          {dishNote(picked)}
        </div>
      )}
      </React.Fragment>
    );
  };

  const groupText = [
    group.adults ? t(`${group.adults} ${group.adults === 1 ? "adult" : "adults"}`, `${group.adults} ${group.adults === 1 ? "adulto" : "adultos"}`) : "",
    group.children ? t(`${group.children} ${group.children === 1 ? "child" : "children"}`, `${group.children} ${group.children === 1 ? "niño" : "niños"}`) : "",
  ].filter(Boolean).join(", ");

  return (
    <div>
      {sections.map((sec) => {
        const chosen = picks.filter((p) => sectionOf(p.dish)?.key === sec.key);
        const groups = sec.grouped
          ? Array.from(new Set(sec.options.map((o) => o.group || ""))).map((g) => {
              const list = sec.options.filter((o) => (o.group || "") === g);
              return { g: t(g, list[0]?.groupEs || g), list };
            })
          : [{ g: "", list: sec.options }];
        return (
          <div key={sec.key} className="arr-kind">
            <div className="arr-kind-head">
              <span className="iq-label">{sec.label}</span>
              <span className={`arr-kind-count${sec.limit !== null && chosen.length >= sec.limit ? " is-full" : ""}`}>
                {sec.limit === null
                  ? t("Choose any", "Elige los que quieras")
                  : chosen.length
                    ? t(`${chosen.length} of ${sec.limit} chosen`, `${chosen.length} de ${sec.limit} elegidos`)
                    : t(`Choose up to ${sec.limit}`, `Elige hasta ${sec.limit}`)}
              </span>
            </div>
            {groups.map(({ g, list }) => (
              <div key={g || "all"}>
                {sec.grouped && g && <p className="arr-dish-group">{g}</p>}
                <div className="arr-dish-grid">{list.map((o) => card(sec, o))}</div>
              </div>
            ))}
            {sec.limit !== null && sec.counts !== false && chosen.length >= 2 && (
              <div className="arr-who">
                <p className="arr-who-title">{t("How many people will have each dish?", "¿Cuántas personas comerán cada platillo?")}</p>
                <p className="arr-who-sub">
                  {t("Each person has one of them. This helps us calculate the ingredients we need.", "Cada persona come uno de ellos. Esto nos ayuda a calcular los ingredientes que necesitamos.")}
                  {groupText ? ` ${part ? t("At the villa for this meal", "En la villa para esta comida") : t("Your group", "Tu grupo")}: ${groupText}.` : ""}
                </p>
                {chosen.map((p) => (
                  <div key={p.dish} className="arr-who-dish">
                    <p className="arr-who-name">{nameOf(p.dish)}</p>
                    <div className="arr-who-counters">
                      {group.adults > 0 && (
                        <Counter label={t("Adults", "Adultos")} value={p.adults} max={leftFor(p.dish, "adults")} onChange={(n) => setCount(p.dish, "adults", n)} />
                      )}
                      {group.children > 0 && (
                        <Counter label={t("Children", "Niños")} value={p.children} max={leftFor(p.dish, "children")} onChange={(n) => setCount(p.dish, "children", n)} />
                      )}
                    </div>
                  </div>
                ))}
                {(() => {
                  const ad = chosen.reduce((s, p) => s + p.adults, 0), ch = chosen.reduce((s, p) => s + p.children, 0);
                  const of = group.adults + group.children;
                  const missA = group.adults - ad, missC = group.children - ch;
                  const miss = [
                    missA > 0 ? t(`${missA} ${missA === 1 ? "adult" : "adults"}`, `${missA} ${missA === 1 ? "adulto" : "adultos"}`) : "",
                    missC > 0 ? t(`${missC} ${missC === 1 ? "child" : "children"}`, `${missC} ${missC === 1 ? "niño" : "niños"}`) : "",
                  ].filter(Boolean).join(t(" and ", " y "));
                  return (
                    <p className={`arr-who-total${miss ? " is-short" : ""}`} aria-live="polite">
                      {miss
                        ? t(`${ad + ch} of ${of} people have a dish. Missing: ${miss}.`, `${ad + ch} de ${of} personas tienen platillo. ${missA + missC === 1 ? "Falta" : "Faltan"}: ${miss}.`)
                        : t(`✓ All ${of} people have a dish.`, `✓ Las ${of} personas tienen platillo.`)}
                    </p>
                  );
                })()}
              </div>
            )}
          </div>
        );
      })}
      {full && (
        <div className="arr-toast" role="alert">
          <p>{full}</p>
          <button type="button" className="arr-limit-x" onClick={() => setFull("")}>
            {t("OK", "Entendido")}
          </button>
        </div>
      )}
      {info && (
        <DishInfo
          o={info}
          on={picks.some((p) => p.dish === info.value)}
          onToggle={() => {
            const sec = sectionOf(info.value);
            if (sec) toggle(sec, info.value);
          }}
          onClose={() => setInfo(null)}
          t={t}
        />
      )}
    </div>
  );
}

/** Grocery step: another family in the group sends their own list (their own link; billed to the main guest). */
function GroceryFamilies({ code, villa, list, setList, es, closed, staff = false }: { code: string; villa: string; list: GroceryFamilyView[]; setList: React.Dispatch<React.SetStateAction<GroceryFamilyView[]>>; es: boolean; closed: boolean; staff?: boolean }) {
  const t = (en: string, esText: string) => (es ? esText : en);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  // Concierge mode: the link is emailed only when the concierge ticks the box
  const [emailIt, setEmailIt] = useState(!staff);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState<Record<string, string>>({});
  const full = (link: string) => (typeof window !== "undefined" ? window.location.origin : "https://www.beyondtravelingmx.com") + link;
  const shareText = (f: GroceryFamilyView) => {
    const first = f.name.trim().split(/\s+/)[0];
    return f.lang === "es"
      ? `¡Hola ${first}! Aquí puedes elegir la despensa de tu familia para nuestra estancia en ${villa}:`
      : `Hi ${first}! Here you can choose your family's groceries for our stay at ${villa}:`;
  };

  const add = async () => {
    const name = form.name.trim();
    if (!name) return setErr(t("Please write their name.", "Escribe su nombre."));
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setErr(t("Please check the email.", "Revisa el correo."));
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/arrival/${encodeURIComponent(code)}/grocery-family`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email: form.email.trim(), phone: form.phone.trim(), lang: es ? "es" : "en", notify: emailIt }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; family?: GroceryFamilyView & { emailed?: boolean } };
      if (!res.ok || !j.family) {
        setErr(
          j.error === "closed"
            ? t("Your arrival guide is already closed. Please write to your concierge.", "Tu guía de llegada ya está cerrada. Escríbele a tu concierge.")
            : j.error === "max"
              ? t("You can add up to 4 families.", "Puedes agregar hasta 4 familias.")
              : t("We couldn't save it. Please try again.", "No se pudo guardar. Inténtalo de nuevo.")
        );
        return;
      }
      const f = j.family;
      setList((l) => [...l, f]);
      setNote((n) => ({
        ...n,
        [f.key]: f.emailed
          ? t(`We emailed ${f.email} their link. You can also share it by WhatsApp.`, `Le mandamos su enlace a ${f.email}. También puedes compartírselo por WhatsApp.`)
          : t("Share their link by WhatsApp or copy it.", "Compártele su enlace por WhatsApp o cópialo."),
      }));
      setForm({ name: "", email: "", phone: "" });
      setAdding(false);
    } catch {
      setErr(t("We couldn't save it. Please try again.", "No se pudo guardar. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (f: GroceryFamilyView) => {
    if (!window.confirm(t(`Remove ${f.name}? Their link will stop working.`, `¿Quitar a ${f.name}? Su enlace dejará de funcionar.`))) return;
    const res = await fetch(`/api/arrival/${encodeURIComponent(code)}/grocery-family`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: f.key }),
    }).catch(() => null);
    if (res?.ok) setList((l) => l.filter((x) => x.key !== f.key));
    else window.alert(t("We couldn't remove it. Please try again.", "No se pudo quitar. Inténtalo de nuevo."));
  };

  const whatsapp = (f: GroceryFamilyView) => {
    const digits = f.phone.replace(/[^\d]/g, "");
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(`${shareText(f)} ${full(f.link)}`)}`, "_blank", "noopener");
  };
  const copy = async (f: GroceryFamilyView) => {
    try {
      await navigator.clipboard.writeText(full(f.link));
      setNote((n) => ({ ...n, [f.key]: t("Link copied.", "Enlace copiado.") }));
    } catch {
      window.prompt(t("Copy their link:", "Copia su enlace:"), full(f.link));
    }
  };

  return (
    <div className="arr-fam">
      <p className="arr-card-title">{t("Another family in your group?", "¿Otra familia en tu grupo?")}</p>
      <p className="arr-hint">
        {t(
          "If someone from another family will choose their own groceries, add them here. They get their own link and their list stays separate. Everything goes on your account.",
          "Si alguien de otra familia va a elegir su propia despensa, agrégalo aquí. Recibe su propio enlace y su lista se guarda aparte. Todo se suma a tu cuenta."
        )}
      </p>

      {list.map((f) => (
        <div key={f.key} className="arr-fam-row">
          <div className="arr-fam-head">
            <span className="arr-fam-name">{f.name}</span>
            <span className={`arr-fam-status${f.sent ? " is-sent" : ""}`}>{f.sent ? t("List received ✓", "Lista recibida ✓") : t("Waiting for their list", "Esperando su lista")}</span>
          </div>
          {!f.sent && (
            <div className="arr-later-actions">
              <button type="button" className="arr-choice" onClick={() => whatsapp(f)}>{t("Send by WhatsApp", "Enviar por WhatsApp")}</button>
              <button type="button" className="arr-link" onClick={() => copy(f)}>{t("Copy link", "Copiar enlace")}</button>
              {!closed && <button type="button" className="arr-link" onClick={() => remove(f)}>{t("Remove", "Quitar")}</button>}
            </div>
          )}
          {note[f.key] && !f.sent && <p className="arr-hint">{note[f.key]}</p>}
        </div>
      ))}

      {!closed && list.length < MAX_GROCERY_FAMILIES && (
        adding ? (
          <div className="arr-fam-form">
            <div className="iq-field"><span className="iq-label">{t("Name", "Nombre")}</span>
              <input className="iq-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("Who will send the list", "Quién enviará la lista")} /></div>
            <div className="iq-field"><span className="iq-label">{t("Email (we'll send them the link)", "Correo (le mandamos el enlace)")}</span>
              <input className="iq-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="iq-field"><span className="iq-label">{t("WhatsApp (optional)", "WhatsApp (opcional)")}</span>
              <input className="iq-input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 555 123 4567" /></div>
            {staff && (
              <label className="arr-toggle">
                <input type="checkbox" checked={emailIt} onChange={(e) => setEmailIt(e.target.checked)} />
                <span>Enviarle su enlace por correo</span>
              </label>
            )}
            {err && <p className="arr-warn">{err}</p>}
            <div className="arr-later-actions">
              <button type="button" className="arr-primary" disabled={busy} onClick={add}>{busy ? t("Saving…", "Guardando…") : staff && !emailIt ? "Agregar" : t("Add and send their link", "Agregar y enviar su enlace")}</button>
              <button type="button" className="arr-link" onClick={() => { setAdding(false); setErr(""); }}>{t("Cancel", "Cancelar")}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="arr-add" onClick={() => setAdding(true)}>
            + {list.length ? t("Add another family", "Agregar otra familia") : t("Add a family that will send its own list", "Agregar una familia que enviará su propia lista")}
          </button>
        )
      )}
    </div>
  );
}

/** Share a page with the rest of the group: the phone's share menu, or WhatsApp on a computer. */
async function shareWithGroup(url: string, text: string) {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ text, url });
      return;
    }
  } catch {
    return; // closed the share menu
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
}

/** Day buttons for the meal planner, calendar style: every day visible, one open at a time. */
function DayTabs({ days, active, onPick, status, es }: { days: string[]; active: number; onPick: (i: number) => void; status: (i: number) => "done" | "off" | ""; es: boolean }) {
  const loc = es ? "es-MX" : "en-US";
  const part = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, o).replace(".", "");
  const done = days.filter((_, i) => status(i) === "done").length;
  const on = days.filter((_, i) => status(i) !== "off").length;
  const first = days[0], last = days[days.length - 1];
  const range = first && last
    ? part(first, { month: "long" }) === part(last, { month: "long" })
      ? part(first, { month: "long", year: "numeric" })
      : `${part(first, { month: "long" })} – ${part(last, { month: "long", year: "numeric" })}`
    : "";
  return (
    <div className="arr-days-wrap">
      <div className="arr-days-head">
        <span className="arr-days-month">{range}</span>
        <span className="arr-days-progress">
          {es ? `${done} de ${on} ${on === 1 ? "día listo" : "días listos"}` : `${done} of ${on} ${on === 1 ? "day planned" : "days planned"}`}
        </span>
      </div>
      <div className="arr-days" role="tablist">
        {days.map((d, i) => {
          const st = status(i);
          const showMonth = i === 0 || part(d, { month: "short" }) !== part(days[i - 1], { month: "short" });
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`${fmtDate(d, es)}${st === "done" ? (es ? ", listo" : ", planned") : st === "off" ? (es ? ", sin desayuno" : ", off") : ""}`}
              className={`arr-day${i === active ? " is-on" : ""}${st ? ` is-${st}` : ""}`}
              onClick={() => onPick(i)}
            >
              <span className="arr-day-wd">{part(d, { weekday: "short" })}</span>
              <span className="arr-day-num">{part(d, { day: "numeric" })}</span>
              {showMonth && <span className="arr-day-mo">{part(d, { month: "short" })}</span>}
              {st === "done" && <span className="arr-day-mark" aria-hidden="true">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A pop-up panel (bottom sheet on phones) for planning one item. */
function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="arr-modal" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="arr-modal-box arr-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="arr-sheet-head">
          <p className="arr-modal-title">{title}</p>
          <button type="button" className="arr-x" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="arr-sheet-body">{children}</div>
        <div className="arr-sheet-foot">{footer}</div>
      </div>
    </div>
  );
}

/** Calendar-style day buttons to pick one or more days of the stay. */
function DayPick({ days, selected, onToggle, es }: { days: string[]; selected: string[]; onToggle: (d: string) => void; es: boolean }) {
  const loc = es ? "es-MX" : "en-US";
  const part = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, o).replace(".", "");
  return (
    <div className="arr-days">
      {days.map((d, i) => {
        const on = selected.includes(d);
        const showMonth = i === 0 || part(d, { month: "short" }) !== part(days[i - 1], { month: "short" });
        return (
          <button key={d} type="button" aria-pressed={on} aria-label={fmtDate(d, es)} className={`arr-day${on ? " is-on" : ""}`} onClick={() => onToggle(d)}>
            <span className="arr-day-wd">{part(d, { weekday: "short" })}</span>
            <span className="arr-day-num">{part(d, { day: "numeric" })}</span>
            {showMonth && <span className="arr-day-mo">{part(d, { month: "short" })}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Shorter category names so the buttons fit on one or two lines. */
const CAT_SHORT: Record<string, L10n> = {
  "ocean-water": { en: "Ocean & Water", es: "Océano y Agua" },
  "wellness-relaxation-beach-lifestyle": { en: "Wellness & Beach", es: "Bienestar y Playa" },
  "golf-sports-adventure": { en: "Golf & Sports", es: "Golf y Deportes" },
  "beach-clubs-day-clubs": { en: "Beach Clubs", es: "Clubes de Playa" },
  "food-dining": { en: "Food & Dining", es: "Gastronomía" },
  "nightlife-entertainment": { en: "Nightlife", es: "Vida Nocturna" },
  "nearby-destinations-day-trips": { en: "Day Trips", es: "Paseos" },
  "seasonal-special-events": { en: "Seasonal Events", es: "Temporadas" },
  "high-end-vip-experiences": { en: "VIP Experiences", es: "Experiencias VIP" },
};

/** Mexican Reserve bookings: their logo, and who takes care of the stay (Beyond Traveling, the sister company). */
export function MexicanReserveBand({ es, full = false }: { es: boolean; full?: boolean }) {
  return (
    <div className="arr-mr">
      <Image src="/logo-mexican-reserve.png" alt="Mexican Reserve" width={440} height={139} className="arr-mr-logo" priority />
      {full ? (
        <p className="arr-mr-text">
          {es
            ? "Tu estancia con Mexican Reserve la atiende el equipo de concierge de Beyond Traveling, nuestra empresa hermana. Somos el mismo equipo de principio a fin."
            : "Your Mexican Reserve stay is taken care of by the concierge team of Beyond Traveling, our sister company. One team from start to finish."}
        </p>
      ) : (
        <p className="arr-mr-text arr-mr-small">{es ? "Con el equipo de concierge de Beyond Traveling, nuestra empresa hermana" : "With the concierge team of Beyond Traveling, our sister company"}</p>
      )}
    </div>
  );
}

const CONCIERGE_WA = "523316029391";
/** "sáb 19 dic" → "Sáb 19 Dic" */
const capDate = (x: string) => x.replace(/(^|[^a-záéíóúñ])([a-záéíóúñ]{3,})(?=[^a-záéíóúñ]|$)/gi, (m, p: string, w: string) => (/^(de|y|a|las)$/i.test(w) ? m : p + w.charAt(0).toUpperCase() + w.slice(1)));

export default function ArrivalForm({ reservation, menus, partner = false, photo = null, locked = [], families = [], concierge = null }: { reservation: Reservation; menus: MenuOptions; partner?: boolean; photo?: string | null; locked?: { key: string; confirmed: boolean }[]; families?: GroceryFamilyView[]; concierge?: { email: string; panel: string } | null }) {
  const es = isEsPath(usePathname() || "/");
  const t = (en: string, esText: string) => (es ? esText : en);
  const r = reservation;
  const KEY = `bt-arrival-${r.code}`;
  // Concierge mode (signed in to the panel + ?concierge=1): edits the guide on the guest's behalf, any day,
  // locked services included, and applies the changes with its own button. The guest never sees it.
  const staff = !!concierge;
  const [notifyGuest, setNotifyGuest] = useState(false);
  const [applied, setApplied] = useState(false);
  // What this rental includes (chosen by the concierge; managed villas use the standard)
  const setup = setupOf(r);
  const cook = setup.kitchen === "cook";
  const chef = setup.kitchen === "chef";

  const pm = setup.puntaMita;
  const includedSeats = cartSeats(setup);
  const ldIncluded = (["lunch", "dinner"] as const).filter((m) => mealIncluded(setup, m));
  const offerExtra = setup.kitchen !== "none" && setup.extraMeals && ldIncluded.length < 2;
  const extraPrice = setup.extraMealsMxn;
  // Menu / activities left for later: deadline (or "as soon as possible" if it already passed)
  const laterDeadline = pendingDeadline(r);
  const todayLocal = (() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; })();
  const laterBy = todayLocal > laterDeadline
    ? (es ? "lo antes posible" : "as soon as you can")
    : (es ? `a más tardar el ${fmtDate(laterDeadline, true)}` : `by ${fmtDate(laterDeadline, false)}`);
  const siteBase = `https://www.beyondtravelingmx.com${es ? "/es" : ""}`;
  // Changes: the guide closes 5 days before arrival; what the concierge already requested or confirmed is locked
  // …unless the concierge opened it again until a date: some sections (opened), or everything if it was never sent
  const reopened = staff ? null : openFor(r);
  const opened = Array.isArray(reopened) && r.answers ? reopened : null;
  const mealsOpened = !!opened?.includes("meals");
  const closeBy = capDate(fmtDate(reopened && r.guideOpen ? r.guideOpen.until : guideCloseDate(r), es));
  const closed = !staff && guideClosed(r) && !reopened;
  // Steps the guest goes through (0 welcome … 6 review)
  const flow = opened ? [...GUIDE_SECTIONS.filter((x) => opened.includes(x.key)).map((x) => x.step as number), 6] : [0, 1, 2, 3, 4, 5, 6];
  const openedNames = (() => {
    const n = GUIDE_SECTIONS.filter((x) => opened?.includes(x.key)).map((x) => (es ? x.es : x.en));
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} ${es ? "y" : "and"} ${n[n.length - 1]}` : n[0] || "";
  })();
  const lockOf = (key: string) => (staff ? null : locked.find((x) => x.key === key || x.key.startsWith(`${key}-`)) || null);
  const waLink = `https://wa.me/${CONCIERGE_WA}`;
  const Locked = ({ k }: { k: string }) => {
    const l = lockOf(k);
    if (!l) return null;
    return (
      <p className="arr-locked">
        🔒 {l.confirmed ? t("Confirmed", "Confirmado") : t("Being booked by your concierge", "Tu concierge ya lo está reservando")}.{" "}
        {t("To change or cancel it, ", "Para cambiarlo o cancelarlo, ")}
        <a href={waLink} target="_blank" rel="noopener">{t("message your concierge", "escríbele a tu concierge")}</a>.
      </p>
    );
  };
  const hdWeek = highDemandOf(r.checkIn) || highDemandOf(addDays(r.checkOut, -1));
  const policy = (
    <p className="arr-policy">
      {t(
        "To book services with our suppliers we ask for a 50% deposit: your concierge sends you the link once availability and prices are confirmed. ",
        "Para reservar servicios con nuestros proveedores pedimos un depósito del 50%: tu concierge te manda el enlace en cuanto confirme disponibilidad y precios. "
      )}
      {hdWeek
        ? t(
            `Your stay is in a high-demand week (${hdWeek.en}): suppliers turn other guests away to hold your booking. Changes and cancellations are free until 5 days before each service; after that, the deposit is kept.`,
            `Tu estancia es en semana de alta demanda (${hdWeek.es}): los proveedores rechazan a otros clientes para apartar tu reservación. Los cambios y cancelaciones son sin cargo hasta 5 días antes de cada servicio; después, se retiene el depósito.`
          )
        : t(
            "Changes and cancellations: free until 48 hours before each service (5 days before in high-demand weeks: Thanksgiving, Christmas & New Year, Holy Week & Easter). After that, the deposit is kept.",
            "Cambios y cancelaciones: sin cargo hasta 48 horas antes de cada servicio (5 días antes en semanas de alta demanda: Thanksgiving, Navidad y Año Nuevo, Semana Santa y Pascua). Después, se retiene el depósito."
          )}
    </p>
  );

  const [a, setA] = useState<ArrivalAnswers>(() => (r.answers ? { ...blankAnswers(r), ...r.answers } : blankAnswers(r)));
  const [stepError, setStepError] = useState("");
  const [fams, setFams] = useState<GroceryFamilyView[]>(families);
  const [discoverCat, setDiscoverCat] = useState(menus.discover[0]?.slug || "");
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<"" | "ok" | "demo">(r.submittedAt ? "ok" : "");
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [askFew, setAskFew] = useState(false); // meals where not everyone has a dish: fix it, or say it's correct
  const [justSent, setJustSent] = useState(false);
  const [kept, setKept] = useState(false); // a service was confirmed while the guest was editing it: that one stayed as it was

  // Demo only: /arrival/demo?sample=large opens the review page filled with a very large sample guide
  const largeSample = (base: ArrivalAnswers): ArrivalAnswers => {
    const pick = (o: Option[] | undefined, i: number) => (o && o.length ? o[i % o.length].value : "");
    const day = (n: number) => addDays(r.checkIn, n);
    const acts = menus.discover.flatMap((c) => c.activities.map((v) => ({ c, v }))).slice(0, 7);
    const TIMES = ["Morning", "Afternoon", "Evening"];
    return normalizeAnswers({
      ...base,
      main: { name: "Alexander Johnson", email: "alex.johnson@example.com", phone: "+1 512 555 0148", address: "1200 Lake Austin Blvd, Austin, TX 78703" },
      people: [
        { name: "Alexander Johnson", age: "45" }, { name: "Linda Johnson", age: "43" }, { name: "Mark Johnson", age: "72" },
        { name: "Susan Johnson", age: "70" }, { name: "Robert Miller", age: "47" }, { name: "Karen Miller", age: "46" },
        { name: "Emma Johnson", age: "15" }, { name: "Olivia Miller", age: "11" }, { name: "Jack Miller", age: "8" },
        { name: "Noah Johnson", age: "2" }, { name: "Lily Miller", age: "0" },
      ],
      babyItems: ["crib", "high-chair", "stroller", "monitor"],
      babyNotes: "2 cribs please, and a baby gate for the stairs",
      transport: "yes",
      arrivals: [
        { id: "a1", party: "Johnson", airline: "Delta", flight: "1948", date: day(0), time: "1:20 pm", people: 6, vehicle: "suburban", intl: true, carSeats: 1, boosters: 0, note: "Stop at Costco on the way" },
        { id: "a2", party: "Miller", airline: "American", flight: "2215", date: day(0), time: "4:05 pm", people: 5, vehicle: "suburban", intl: true, carSeats: 1, boosters: 1 },
      ],
      departures: [
        { id: "d1", party: "Johnson", airline: "", flight: "", date: r.checkOut, time: "", people: 6, vehicle: "suburban", intl: true, carSeats: 1, boosters: 0, private: true },
        { id: "d2", party: "Miller", airline: "American", flight: "1180", date: r.checkOut, time: "2:50 pm", people: 5, vehicle: "suburban", intl: true, carSeats: 1, boosters: 1 },
      ],
      lateCheckout: { want: true, time: "1:00 pm" },
      grocery: "yes",
      diet: [
        { id: "x1", who: "Emma Johnson", tags: ["nuts"], notes: "Severe peanut allergy, carries an EpiPen" },
        { id: "x2", who: "Karen Miller", tags: ["gluten-free", "dairy-free"], notes: "" },
        { id: "x3", who: "Mark Johnson", tags: ["shellfish"], notes: "" },
      ],
      meals: base.meals.map((m, i) => ({
        ...m,
        breakfast: { ...m.breakfast, on: true, time: i % 2 ? "8:30 am" : "9:00 am", note: i === 1 ? "Two of us will eat at 10:30" : undefined, savory: [{ dish: pick(menus.savory, i), adults: 0, children: 0, ...(i === 1 ? { note: "add bacon" } : {}) }], sweet: [{ dish: pick(menus.sweet, i), adults: 0, children: 0 }] },
        lunch: { ...m.lunch, on: i % 3 === 1, time: "2:00 pm", dishes: [{ dish: pick(menus.lunch, i), adults: 0, children: 0 }] },
        dinner: { ...m.dinner, on: i % 2 === 0, time: "7:30 pm", dishes: [{ dish: pick(menus.dinner, i), adults: 0, children: 0 }, { dish: pick(menus.dinner, i + 3), adults: 0, children: 0 }] },
      })),
      extraMeals: "yes",
      carts: [
        { id: "g1", size: "6", qty: 1, from: day(0), to: r.checkOut },
        { id: "g2", size: "4", qty: 1, from: day(2), to: day(5) },
      ],
      celebrations: [
        { id: "c1", date: day(3), kind: "birthday", occasion: "Linda's 43rd", prepare: ["cake", "decoration", "flowers"], notes: "Surprise – chocolate cake" },
        { id: "c2", date: day(5), kind: "anniversary", occasion: "Mark & Susan's 50th", prepare: ["champagne", "flowers"], notes: "Dinner on the terrace" },
      ],
      activities: [
        ...acts.map(({ c, v }, i) => ({
          id: `t${i}`, category: c.title.en, activity: v.title.en, option: v.options[0]?.en || "", flexible: i === 6,
          slots: i === 6 ? [] : [{ date: day(1 + (i % 5)), time: TIMES[i % 3] }, ...(i % 2 ? [{ date: day(2 + (i % 4)), time: TIMES[(i + 1) % 3] }] : [])],
          people: String(2 + (i % 5)), notes: i === 0 ? "Kids are beginners" : "",
        })),
        { id: "r1", category: "Reservations", activity: "Dinner reservation", option: "", flexible: false, slots: [{ date: day(2), time: "Evening" }], people: "11", notes: "Tuna Blanca, 8:00 pm" },
        { id: "r2", category: "Reservations", activity: "Tee time", option: "", flexible: false, slots: [{ date: day(4), time: "Morning" }], people: "4", notes: "Pacífico course" },
        { id: "r3", category: "Reservations", activity: "Tennis / padel / pickleball court", option: "", flexible: true, slots: [], people: "4", notes: "Padel" },
      ],
      notes: "We'd love fresh flowers in the master bedroom and extra beach towels. Mark uses a cane, so a room on the ground floor would be ideal.",
      chefNotes: "Mostly Mexican food, not too spicy for the kids. Grilled fish one night.",
    });
  };

  // Restore unsent progress from this device (newer than what was saved, if any)
  useEffect(() => {
    try {
      if (r.code === "demo" && new URLSearchParams(window.location.search).get("sample") === "large") {
        setA(largeSample(blankAnswers(r)));
        setStep(6); // Review & confirm
        setLoaded(true);
        return;
      }
      const raw = staff ? null : window.localStorage.getItem(KEY);
      const savedAt = (x: { at?: number }) => x.at || 0;
      if (raw) {
        const saved = JSON.parse(raw) as { a: ArrivalAnswers; step: number; at?: number };
        // Progress on this device from before the last send (or a change applied by the concierge) is out of date
        if (saved?.a?.main && !(r.submittedAt && savedAt(saved) < Date.parse(r.submittedAt)) && !(opened && savedAt(saved) < Date.parse(r.guideOpen?.at || ""))) {
          const base = blankAnswers(r);
          const mine = normalizeAnswers({
            ...base,
            ...saved.a,
            activities: (saved.a.activities || []).filter((x: ActivityRequest) => Array.isArray(x.slots)),
          });
          setA(opened && r.answers ? onlySections({ ...base, ...r.answers }, mine, opened) : mine);
          setStep(flow.includes(saved.step || 0) ? saved.step || 0 : flow[0]);
          setSent("");
        }
      } else if (!opened && r.submittedAt && ["menu", "activities"].includes(new URLSearchParams(window.location.search).get("go") || "")) {
        // From a reminder: open the menu (or activities) straight away
        const toMenu = new URLSearchParams(window.location.search).get("go") === "menu";
        if (toMenu) setA((x) => ({ ...x, menuLater: false })); // show the dishes to choose
        setSent("");
        setStep(toMenu ? 3 : 5);
      } else if (r.draft?.answers?.main && !r.submittedAt) {
        // Progress saved from another device
        const base = blankAnswers(r);
        setA(normalizeAnswers({ ...base, ...r.draft.answers, activities: (r.draft.answers.activities || []).filter((x: ActivityRequest) => Array.isArray(x.slots)) }));
        setStep(r.draft.step || 0);
      }
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, [KEY]);

  useEffect(() => {
    if (!loaded || sent || staff) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ a, step, at: Date.now() }));
    } catch {
      /* ignore */
    }
  }, [a, step, loaded, sent, KEY]);

  const up = (fn: (x: ArrivalAnswers) => ArrivalAnswers) => {
    setA((x) => fn(x));
    setError("");
    setStepError("");
    setAskFew(false);
  };

  // A day's note for the chef is kept as its own line in chefNotes ("dom 27 de dic · comida y cena: …"),
  // so it reaches the review, the itinerary and the concierge with the rest of the chef notes.
  const dayNoteKey = (date: string, part: "b" | "ld") =>
    `${fmtDate(date, es)} · ${part === "b" ? t("breakfast", "desayuno") : t("lunch & dinner", "comida y cena")}: `;
  const dayNote = (date: string, part: "b" | "ld") => {
    const k = dayNoteKey(date, part);
    const line = (a.chefNotes || "").split("\n").find((l) => l.startsWith(k));
    return line ? line.slice(k.length) : "";
  };
  const setDayNote = (date: string, part: "b" | "ld", v: string) => {
    const k = dayNoteKey(date, part);
    const text = v.replace(/\n/g, " ");
    up((x) => {
      const lines = (x.chefNotes || "").split("\n");
      const at = lines.findIndex((l) => l.startsWith(k));
      if (at >= 0) {
        if (text) lines[at] = k + text;
        else lines.splice(at, 1);
      } else if (text) {
        while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
        lines.push(k + text);
      }
      return { ...x, chefNotes: lines.join("\n") };
    });
  };

  const counts = groupCounts(a.people);

  // ── Meal planner: one day open at a time, up to MAX_DISHES of each kind ──
  const [bDay, setBDay] = useState(0);
  const [lDay, setLDay] = useState(0);
  const breakfastIdx = a.meals.map((m, i) => (m.date === r.checkIn ? -1 : i)).filter((i) => i >= 0);
  const extraIdx = a.meals.map((m, i) => (m.date === r.checkOut ? -1 : i)).filter((i) => i >= 0);
  const dishLabel = (dish: string) => { const o = [...menus.savory, ...menus.sweet, ...menus.lunch, ...menus.dinner].find((x) => x.value === dish); return o ? t(o.label, o.labelEs || o.label) : dish; };
  const setMeal = (i: number, fn: (m: MealDay) => MealDay) => up((x) => ({ ...x, meals: x.meals.map((y, j) => (j === i ? fn(y) : y)) }));
  const eaters = { adults: counts.adults + counts.unknown, children: counts.children + counts.under5 };
  // Someone stays only part of the trip: each meal counts who is at the villa then
  const somePart = a.people.some((p) => p.from || p.to);
  const eatersAt = (date: string, meal: "breakfast" | "lunch" | "dinner") => {
    if (!somePart) return eaters;
    const c = groupCounts(peopleAt(a.people, date, meal));
    return { adults: c.adults + c.unknown, children: c.children + c.under5 };
  };
  const partAt = (date: string, meal: "breakfast" | "lunch" | "dinner") => { const e = eatersAt(date, meal); return e.adults + e.children !== eaters.adults + eaters.children; };
  const [addPart, setAddPart] = useState(false);
  const partKey = a.people.map((p) => `${p.from || ""}>${p.to || ""}`).join();
  // Continue is always on screen, but its message is at the end of the page: bring it into view
  useEffect(() => {
    if (askFew || stepError) document.getElementById(askFew ? "arr-few" : "arr-step-error")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [askFew, stepError]);
  // Nobody can be counted for a dish beyond the group's own size (e.g. after removing a guest)
  useEffect(() => {
    if (!loaded || (opened && !mealsOpened)) return; // meals not opened: they stay as they were sent
    const fit = (m: MealDay): MealDay => {
      const sv = fitPicks(m.breakfast.savory, savorySections, eatersAt(m.date, "breakfast"));
      const sw = fitPicks(m.breakfast.sweet, sweetSections, eatersAt(m.date, "breakfast"));
      const lu = fitPicks(m.lunch.dishes, extraSections("lunch"), eatersAt(m.date, "lunch"));
      const di = fitPicks(m.dinner.dishes, extraSections("dinner"), eatersAt(m.date, "dinner"));
      if (sv === m.breakfast.savory && sw === m.breakfast.sweet && lu === m.lunch.dishes && di === m.dinner.dishes) return m;
      return { ...m, breakfast: { ...m.breakfast, savory: sv, sweet: sw }, lunch: { ...m.lunch, dishes: lu }, dinner: { ...m.dinner, dishes: di } };
    };
    if (a.meals.every((m) => fit(m) === m)) return;
    setA((x) => ({ ...x, meals: x.meals.map(fit) }));
  }, [loaded, a.meals, eaters.adults, eaters.children, partKey]);
  const fullMsg = (kindEn: string, kindEs: string, mealEn: string, mealEs: string) =>
    t(
      `Sorry, we can only prepare up to ${MAX_DISHES} different ${kindEn} per ${mealEn}. There's only one person cooking, and the kitchen equipment doesn't allow for more. Tap a chosen dish to swap it.`,
      `Lo sentimos, solo podemos preparar hasta ${MAX_DISHES} ${kindEs} diferentes por ${mealEs}. Solo hay una persona cocinando y el equipo de la cocina no permite más. Toca un platillo elegido para cambiarlo.`
    );
  const savorySections: DishSection[] = [
    { key: "savory", label: t("Savory", "Salado"), options: menus.savory, limit: MAX_DISHES, full: fullMsg("savory dishes", "platillos salados", "breakfast", "desayuno") },
  ];
  const sweetSections: DishSection[] = [
    { key: "sweet", label: t("Sweet", "Dulce"), options: menus.sweet, limit: MAX_DISHES, full: fullMsg("sweet dishes", "platillos dulces", "breakfast", "desayuno") },
  ];
  const extraSections = (meal: "lunch" | "dinner"): DishSection[] => {
    const opts = meal === "lunch" ? menus.lunch : menus.dinner;
    const [mEn, mEs] = meal === "lunch" ? ["lunch", "comida"] : ["dinner", "cena"];
    const by = (...c: NonNullable<Option["course"]>[]) => opts.filter((o) => c.includes(o.course || "main"));
    const list: DishSection[] = [
      { key: "starter", label: t("Starters & sides", "Entradas y guarniciones"), options: by("starter"), limit: MAX_DISHES, full: fullMsg("starters or sides", "entradas o guarniciones", mEn, mEs), counts: false },
      { key: "salad", label: t("Salads", "Ensaladas"), options: by("salad"), limit: MAX_DISHES, full: fullMsg("salads", "ensaladas", mEn, mEs), counts: false },
      // Children's dishes are main dishes too: 2 in total between both menus
      {
        key: "main",
        label: t("Main dishes", "Platos fuertes"),
        options: by("main", "kids"),
        limit: MAX_DISHES,
        full: fullMsg("main dishes (including children's dishes)", "platos fuertes (incluidos los de niños)", mEn, mEs),
        grouped: true,
      },
      { key: "dessert", label: t("Desserts", "Postres"), options: by("dessert"), limit: MAX_DISHES, full: fullMsg("desserts", "postres", mEn, mEs) },
    ];
    return list.filter((x) => x.options.length);
  };
  /** 2+ dishes of a limited kind, but someone's count is still empty. */
  const missingCounts = (picks: DishPick[], secs: DishSection[]) =>
    secs.some((sec) => {
      if (sec.limit === null || sec.counts === false) return false;
      const ch = picks.filter((p) => sec.options.some((o) => o.value === p.dish));
      return ch.length >= 2 && ch.some((p) => !p.adults && !p.children);
    });
  /** Meals with two dishes of a kind whose people add up to fewer than the group (nobody counted twice, so never more). */
  const sizeAt = (date: string, meal: "breakfast" | "lunch" | "dinner") => { const e = eatersAt(date, meal); return e.adults + e.children; };
  const uneven = !cook || a.menuLater ? [] : a.meals.flatMap((m) =>
    (["breakfast", "lunch", "dinner"] as const).flatMap((meal) => {
      if (!m[meal].on || !mealOffered(setup, a, meal) || m.date === (meal === "breakfast" ? r.checkIn : r.checkOut)) return [];
      if (!mealsOpened && lockOf(`${meal}-${m.date}`)) return []; // can't be changed here
      const parts: [DishPick[], DishSection[]][] = meal === "breakfast" ? [[m.breakfast.savory, savorySections], [m.breakfast.sweet, sweetSections]] : [[m[meal].dishes, extraSections(meal)]];
      const size = sizeAt(m.date, meal);
      const kinds = parts.flatMap(([picks, secs]) =>
        secs.flatMap((sec) => {
          if (sec.counts === false || sec.limit === null) return [];
          const ch = picks.filter((p) => sec.options.some((o) => o.value === p.dish));
          const n = ch.reduce((sum, p) => sum + p.adults + p.children, 0);
          return ch.length >= 2 && n < size ? [{ k: sec.key, n, label: sec.label }] : [];
        })
      );
      // The confirmation is for these numbers only: if they change, we ask again
      return kinds.length ? [{ date: m.date, meal, size, kinds, sig: `${m.date}|${meal}|${kinds.map((x) => `${x.k}:${x.n}/${size}`).join(",")}` }] : [];
    })
  );
  const pendingFew = uneven.filter((x) => !(a.fewOk || []).includes(x.sig));
  const fewOf = (date: string, meal: string) => {
    const x = uneven.find((y) => y.date === date && y.meal === meal);
    return x ? fewText({ of: x.size, kinds: x.kinds }, es) : "";
  };
  /** The answers to send, with those meals marked for the cook. */
  const withFew = (x: ArrivalAnswers): ArrivalAnswers => ({
    ...x,
    meals: x.meals.map((m) => {
      const of = (meal: "breakfast" | "lunch" | "dinner") => {
        const u = uneven.find((y) => y.date === m.date && y.meal === meal);
        return u ? { of: u.size, kinds: u.kinds.map(({ k, n }) => ({ k, n })) } : undefined;
      };
      // Meals that can't be changed here keep what they had
      const mark = <T extends { few?: unknown }>(meal: "breakfast" | "lunch" | "dinner", v: T): T => (!mealsOpened && lockOf(`${meal}-${m.date}`) ? v : { ...v, few: of(meal) });
      return { ...m, breakfast: mark("breakfast", m.breakfast), lunch: mark("lunch", m.lunch), dinner: mark("dinner", m.dinner) };
    }),
  });
  const fixMeal = (x: { date: string; meal: string }) => {
    const jump = () => {
      if (x.meal === "breakfast") goDay(setBDay, breakfastIdx.findIndex((j) => a.meals[j].date === x.date), "arr-breakfast");
      else goDay(setLDay, extraIdx.findIndex((j) => a.meals[j].date === x.date), "arr-extra");
    };
    setAskFew(false);
    setError("");
    if (step === 3) jump();
    else { go(3); setTimeout(jump, 400); }
  };
  // Someone who isn't at the villa those days: their dates fix every meal at once
  const partHint = flow.includes(1) ? (
    <span style={{ display: "block", margin: "0 0 12px" }}>
      {t("Is someone staying only part of the trip? ", "¿Alguien se queda solo parte del viaje? ")}
      <button type="button" className="arr-link" style={{ minHeight: 32, background: "none" }} onClick={() => { setAskFew(false); setError(""); setAddPart(true); go(1); setTimeout(() => document.getElementById("arr-part")?.scrollIntoView({ behavior: "smooth", block: "center" }), 500); }}>
        {t("Add their dates", "Agrega sus fechas")}
      </button>
      {t(" and we'll count only who is at the villa each day.", " y contaremos solo a quienes están en la villa cada día.")}
    </span>
  ) : null;
  const fewList = (
    <span className="arr-reqs" style={{ display: "block", margin: "12px 0" }}>
      {pendingFew.map((x) => (
        <span key={x.sig} className="arr-req">
          <span className="min-w-0">
            <span className="arr-req-title" style={{ display: "block" }}>{capDate(fmtDate(x.date, es))} · {x.meal === "breakfast" ? t("Breakfast", "Desayuno") : x.meal === "lunch" ? t("Lunch", "Comida") : t("Dinner", "Cena")}</span>
            <span className="arr-req-sub" style={{ display: "block" }}>{x.kinds.map((y) => `${y.label}: ${t(`${y.n} of ${x.size} people`, `${y.n} de ${x.size} personas`)}`).join(" · ")}</span>
          </span>
          <button type="button" className="arr-link" style={{ minHeight: 44, flexShrink: 0, background: "none" }} aria-label={`${t("Fix it", "Corregir")}: ${capDate(fmtDate(x.date, es))}`} onClick={() => fixMeal(x)}>{t("Fix it", "Corregir")}</button>
        </span>
      ))}
    </span>
  );
  const fewBox = askFew && pendingFew.length > 0 && (
    <div className="arr-note mt-6" role="alert" id="arr-few">
      <b>{t("In these meals, not everyone in your group has a dish:", "En estas comidas, no todos en tu grupo tienen platillo:")}</b>
      {fewList}
      {partHint}
      <button
        type="button"
        className="arr-choice"
        onClick={() => {
          setA((x) => ({ ...x, fewOk: uneven.map((y) => y.sig) }));
          setAskFew(false);
          setError("");
          if (step === 3) go(flow[flow.indexOf(3) + 1] ?? 6);
        }}
      >
        {t("It's correct, not everyone will have one", "Es correcto, no todos van a comer")}
      </button>
    </div>
  );
  /** A chosen dish that still needs a choice (eggs or chicken…), as a message; "" when all are complete. */
  const missingChoice = (): string => {
    if (!cook || a.menuLater) return "";
    if (needsJuice(r, a) && !juiceText(a.juice))
      return t("Please choose the juice for your breakfasts: orange, green or both.", "Elige el jugo para tus desayunos: naranja, verde o ambos.");
    const x = openDishes(r, a).find((y) => mealsOpened || !lockOf(`${y.meal}-${y.date}`));
    if (x) {
      const [mEn, mEs] = { breakfast: ["breakfast", "el desayuno"], lunch: ["lunch", "la comida"], dinner: ["dinner", "la cena"] }[x.meal];
      const opts = (k: "en" | "es") => openChoices(x.pick).map((g) => g.options.map((y) => y[k]).join(" / ")).join("; ");
      return t(
        `${dishLabel(x.pick.dish)} (${mEn}, ${fmtDate(x.date)}): please choose an option (${opts("en")}), so we know what to buy.`,
        `${dishLabel(x.pick.dish)} (${mEs} del ${capDate(fmtDate(x.date, true))}): elige una opción (${opts("es")}), para saber qué comprar.`
      );
    }
    return "";
  };
  const goDay = (set: (n: number) => void, n: number, anchor: string) => {
    set(n);
    document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ── Celebrations & activities: planned in a pop-up, listed compactly ──
  const [actDraft, setActDraft] = useState<{ req: ActivityRequest; time: string; isNew: boolean } | null>(null);
  const [celDraft, setCelDraft] = useState<{ c: Celebration; isNew: boolean } | null>(null);
  const groupSize = Math.max(1, eaters.adults + eaters.children);
  const actName = (x0: ActivityRequest) => {
    const act = menus.discover.flatMap((c) => c.activities).find((v) => v.title.en === x0.activity);
    const res = RESERVATIONS.find((v) => v.key === x0.activity);
    return act ? (es ? act.title.es : act.title.en) : res ? (es ? res.es : res.en) : x0.activity;
  };
  const actTitle = (x0: ActivityRequest) => {
    const act = menus.discover.flatMap((c) => c.activities).find((v) => v.title.en === x0.activity);
    const name = actName(x0);
    const opt = act?.options.find((o) => o.en === x0.option);
    return opt ? `${es ? opt.es : opt.en} · ${name}` : name;
  };
  const actSummary = (x0: ActivityRequest) => {
    const loc = es ? "es-MX" : "en-US";
    const short = (d: string) => {
      const x = new Date(`${d}T12:00:00`);
      return `${x.toLocaleDateString(loc, { weekday: "short" }).replace(".", "")} ${x.getDate()}`;
    };
    const days = x0.slots.filter((sl) => sl.date);
    const when = x0.flexible ? t("Any day", "Cualquier día") : days.length ? days.map((sl) => short(sl.date)).join(t(" or ", " o ")) : t("Dates to confirm", "Fechas por confirmar");
    const time = days[0]?.time ? slotTime(days[0].time, es) : "";
    return [RESTAURANT_MEAL[x0.activity] ? x0.notes.trim() : "", when, time, x0.people ? t(`${x0.people} ${x0.people === "1" ? "person" : "people"}`, `${x0.people} ${x0.people === "1" ? "persona" : "personas"}`) : ""].filter(Boolean).join(" · ");
  };
  const openAct = (x0: ActivityRequest) =>
    !locked.some((l) => l.key === `act-${x0.id}`) && setActDraft({ req: { ...x0, slots: x0.slots.map((sl) => ({ ...sl })) }, time: x0.slots[0]?.time || "", isNew: false });

  // ── Review: the answers as designed cards (same content the concierge receives) ──
  const reviewView = (confirm: React.ReactNode) => {
    const itL = itinerary(r, a, es ? "es" : "en");
    const itEn = es ? itinerary(r, a, "en") : itL;
    const sec = (pred: (enTitle: string) => boolean) => itL.sections.filter((_, i) => pred(itEn.sections[i]?.title || ""));
    const clean = (s: string) => s.replace(/^-\s*/, "");
    const nights = Math.max(1, Math.round((new Date(`${r.checkOut}T12:00:00`).getTime() - new Date(`${r.checkIn}T12:00:00`).getTime()) / 86400000));
    const people = a.people.filter((p) => p.name.trim());
    const allOpts = [...menus.savory, ...menus.sweet, ...menus.lunch, ...menus.dinner];
    const optOf = (v: string) => allOpts.find((o) => o.value === v);
    const loc = es ? "es-MX" : "en-US";
    const wd = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, { weekday: "short" }).replace(".", "");
    const mo = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, { month: "short" }).replace(".", "");

    const Icon = ({ d }: { d: string }) => (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="arr-rv-ico">
        <path d={d} />
      </svg>
    );
    const ICONS = {
      guest: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
      group: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
      plane: "M2 16l20-8-6 12-3-5-5 3 1-5z",
      food: "M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 2-3 5-3 8h3v10",
      cart: "M3 17h2l2-8h11l2 8h1M7 9l1-4h8l1 4M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
      gift: "M3 10h18v4H3zM5 14v7h14v-7M12 10v11M12 10c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z",
      compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
      note: "M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6",
      receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h4",
    };
    const Card = ({ icon, title, step: s, children, wide }: { icon: keyof typeof ICONS; title: string; step: number; children: React.ReactNode; wide?: boolean }) => (
      <section className={`arr-rv-card${wide ? " arr-rv-wide" : ""}`}>
        <div className="arr-rv-head">
          <Icon d={ICONS[icon]} />
          <h2 className="arr-rv-title">{title}</h2>
          {flow.includes(s) && <button type="button" className="arr-rv-edit" onClick={() => go(s)}>{t("Edit", "Editar")}</button>}
        </div>
        <div className="arr-rv-body">{children}</div>
      </section>
    );
    const List = ({ items }: { items: string[] }) => (
      <ul className="arr-rv-list">{items.filter((x) => clean(x).trim() && clean(x).trim() !== "—").map((x, i) => <li key={i}>{clean(x)}</li>)}</ul>
    );
    const Dish = ({ p }: { p: DishPick }) => {
      const o = optOf(p.dish);
      const cnt = [p.adults ? `${p.adults} ${t(p.adults === 1 ? "adult" : "adults", p.adults === 1 ? "adulto" : "adultos")}` : "", p.children ? `${p.children} ${t(p.children === 1 ? "child" : "children", p.children === 1 ? "niño" : "niños")}` : ""].filter(Boolean).join(", ");
      return (
        <li className="arr-rv-dish">
          <span className="arr-rv-dish-img">{o?.img && <Image src={o.img} alt="" fill sizes="40px" className="object-cover" />}</span>
          <span className="arr-rv-dish-name">{o ? t(o.label, o.labelEs || o.label) : p.dish}</span>
          {cnt && <span className="arr-rv-dish-n">{cnt}</span>}
        </li>
      );
    };

    const mealDays = a.meals
      .map((m) => ({
        m,
        b: m.date !== r.checkIn && m.breakfast.on && mealOffered(setup, a, "breakfast"),
        l: m.date !== r.checkOut && m.lunch.on && mealOffered(setup, a, "lunch"),
        d: m.date !== r.checkOut && m.dinner.on && mealOffered(setup, a, "dinner"),
        out: mealsOut(r, a, m),
      }))
      .filter((x) => x.b || x.l || x.d || x.out.length);
    // Consecutive days with exactly the same meals are shown once ("Sun 20 – Fri 25")
    const sig = (x: (typeof mealDays)[number]) =>
      JSON.stringify([x.b && x.m.breakfast.time, x.b && x.m.breakfast.savory, x.b && x.m.breakfast.sweet, x.b && x.m.breakfast.note, x.l && x.m.lunch, x.d && x.m.dinner, x.out]);
    const mealGroups: { first: (typeof mealDays)[number]; last: string; days: number }[] = [];
    for (const x of mealDays) {
      const g = mealGroups[mealGroups.length - 1];
      const consecutive = !!g && Math.round((new Date(`${x.m.date}T12:00:00`).getTime() - new Date(`${g.last}T12:00:00`).getTime()) / 86400000) === 1;
      if (g && consecutive && sig(g.first) === sig(x)) { g.last = x.m.date; g.days++; }
      else mealGroups.push({ first: x, last: x.m.date, days: 1 });
    }

    const charges = servicesFromAnswers(r, a).filter((x) => x.cost !== null && x.charge);
    const total = charges.reduce((s, x) => s + (x.cost || 0), 0);
    const arrival = sec((tt) => /^Airport transfers|^Arrival|^Late check-out/.test(tt));
    const food = sec((tt) => /^Grocery|^Allergies|^For the chef/.test(tt)).filter((x) => x.items.some((i) => clean(i).trim() && clean(i).trim() !== "—"));
    const carts = sec((tt) => /^Extra golf carts/.test(tt));
    const notes = sec((tt) => /^Other notes/.test(tt));
    const group = sec((tt) => tt === "Group")[0];

    // ── Arrival / departure, built from the answers (things still open are marked) ──
    type Line = { k: string; v: string; miss?: boolean; open?: string };
    const tbc = t("to be confirmed", "por confirmar");
    const fl = (f: { airline: string; flight: string; private?: boolean }) =>
      f.private ? t("Private flight", "Vuelo privado") : `${f.airline} ${f.flight}`.trim() || t("Flight", "Vuelo");
    const arrLines: Line[] = [];
    const depLines: Line[] = [];
    if (a.transport === "yes") {
      a.arrivals.forEach((f) => {
        const w = villaArrivalWindow(rideOf(a.arrivals, f, false).landing);
        arrLines.push({ k: fmtDate(f.date, es), v: `${fl(f)} · ${t("lands", "aterriza")} ${f.time || tbc}`, miss: !f.time, open: t(`Landing time (${fmtDate(f.date, es)})`, `Hora de llegada (${fmtDate(f.date, es)})`) });
        arrLines.push({ k: t("Transfer", "Traslado"), v: [leadOf(a.arrivals, f, false) ? "" : vehicleName(f.vehicle), sharedText(a.arrivals, f, false, es), `${f.people} ${t("people", "personas")}`, w ? t(`at the villa ~${w.eta}`, `a la villa ~${w.eta}`) : ""].filter(Boolean).join(" · ") });
      });
      a.departures.forEach((f) => {
        const p = f.private ? null : rideOf(a.departures, f, true).pickup;
        depLines.push({ k: fmtDate(f.date, es), v: `${fl(f)} · ${t("departs", "sale")} ${f.time || tbc}`, miss: !f.time, open: t(`Departure time (${fmtDate(f.date, es)})`, `Hora de salida (${fmtDate(f.date, es)})`) });
        depLines.push({ k: t("Transfer", "Traslado"), v: [leadOf(a.departures, f, true) ? "" : vehicleName(f.vehicle), sharedText(a.departures, f, true, es), p ? t(`pickup ${p}`, `recogida ${p}`) : ""].filter(Boolean).join(" · ") });
      });
    } else if (a.transport === "no") {
      const o = a.ownArrival;
      const d0 = a.ownDeparture;
      if (a.ownMode === "car") {
        const w = carArrivalWindow(o.time);
        arrLines.push({ k: fmtDate(o.date, es), v: `${t("By car", "En auto")} · ${o.time ? `~${o.time}` : tbc}`, miss: !o.time, open: t("Arrival time at the villa", "Hora de llegada a la villa") });
        if (w) arrLines.push({ k: "Concierge", v: t(`waits for you ${w.from}–${w.to}`, `te espera ${w.from}–${w.to}`) });
        depLines.push({ k: fmtDate(d0.date, es), v: `${t("Leaving the villa", "Salida de la villa")} ${d0.time || tbc}`, miss: !d0.time, open: t("Time you leave the villa", "Hora de salida de la villa") });
      } else if (a.ownMode === "flight") {
        const w = villaArrivalWindow(o.time);
        arrLines.push({ k: fmtDate(o.date, es), v: `${fl(o)} · ${t("lands", "aterriza")} ${o.time || tbc}`, miss: !o.time, open: t(`Landing time (${fmtDate(o.date, es)})`, `Hora de llegada (${fmtDate(o.date, es)})`) });
        arrLines.push({ k: t("Transfer", "Traslado"), v: [t("Own transportation", "Transporte propio"), w ? t(`at the villa ~${w.eta}`, `a la villa ~${w.eta}`) : ""].filter(Boolean).join(" · ") });
        depLines.push({ k: fmtDate(d0.date, es), v: `${fl(d0)} · ${t("departs", "sale")} ${d0.time || tbc}`, miss: !d0.time, open: t(`Departure time (${fmtDate(d0.date, es)})`, `Hora de salida (${fmtDate(d0.date, es)})`) });
      }
    }
    if (a.lateCheckout?.want) depLines.push({ k: t("Late check-out", "Salida tardía"), v: t(`until ${a.lateCheckout.time} (to be confirmed)`, `hasta las ${a.lateCheckout.time} (por confirmar)`) });

    const groceryLink = `${es ? "/es" : ""}/groceries?code=${encodeURIComponent(r.code)}&name=${encodeURIComponent(a.main.name)}&villa=${encodeURIComponent(r.villa)}&arrival=${r.checkIn}`;
    const diet = sec((tt) => /^Allergies/.test(tt)).flatMap((x) => x.items).filter((i) => clean(i).trim() && clean(i).trim() !== "—");
    const chefNotes = sec((tt) => /^For the chef/.test(tt)).flatMap((x) => x.items);
    const baby = sec((tt) => /^Baby items/.test(tt)).flatMap((x) => x.items);
    const pend = pendingItems(r, a);
    const open: string[] = [
      ...[...arrLines, ...depLines].filter((x) => x.miss).map((x) => x.open || x.k),
      ...(pend.includes("menu") ? [t(`Menu: choose the dishes ${laterBy}`, `Menú: elige los platillos ${laterBy}`)] : []),
      ...(pend.includes("activities") ? [t(`Celebrations & activities: add them ${laterBy}`, `Celebraciones y actividades: agrégalas ${laterBy}`)] : []),
    ];
    const requests = a.activities.length + a.celebrations.length;
    const dishNames = (picks: DishPick[]) => picks.map((p) => { const o = optOf(p.dish); const n = [choicesText(p, es), cleanNote(p.note)].filter(Boolean).join("; "); return (chosenName(p, es) || (o ? t(o.label, o.labelEs || o.label) : p.dish)) + (n ? ` (${n})` : ""); }).join(", ");
    const KV = ({ lines }: { lines: Line[] }) => (
      <dl className="arr-rv-kv">
        {lines.map((x, i) => (
          <React.Fragment key={i}>
            <dt>{x.k}</dt>
            <dd>{x.miss ? <span className="arr-rv-miss">{x.v}</span> : x.v}</dd>
          </React.Fragment>
        ))}
      </dl>
    );

    // ── Tables (same style as the meals) ──
    const shortDay = (d: string) => {
      const x = new Date(`${d}T12:00:00`);
      return `${x.toLocaleDateString(loc, { weekday: "short" }).replace(".", "")} ${x.getDate()} ${mo(d)}`;
    };
    type FRow = { key: string; date: string; flight: string; time: string; miss: boolean; transfer: string; extra: string; note?: string };
    const arrRows: FRow[] = [];
    const depRows: FRow[] = [];
    if (a.transport === "yes") {
      a.arrivals.forEach((f) => {
        const w = villaArrivalWindow(rideOf(a.arrivals, f, false).landing);
        arrRows.push({ key: f.id, date: f.date, flight: fl(f), time: f.time, miss: !f.time, transfer: [leadOf(a.arrivals, f, false) ? "" : vehicleName(f.vehicle), `${f.people} ${t("people", "personas")}`, sharedText(a.arrivals, f, false, es)].filter(Boolean).join(" · "), extra: w ? `~${w.eta}` : "", note: noteText(f.note, es) });
      });
      a.departures.forEach((f) => {
        const p = f.private ? null : rideOf(a.departures, f, true).pickup;
        depRows.push({ key: f.id, date: f.date, flight: fl(f), time: f.time, miss: !f.time, transfer: [leadOf(a.departures, f, true) ? "" : vehicleName(f.vehicle), `${f.people} ${t("people", "personas")}`, sharedText(a.departures, f, true, es)].filter(Boolean).join(" · "), extra: p || "", note: noteText(f.note, es) });
      });
    } else if (a.transport === "no" && a.ownMode) {
      const o = a.ownArrival;
      const d0 = a.ownDeparture;
      const car = a.ownMode === "car";
      const w = car ? null : villaArrivalWindow(o.time);
      arrRows.push({ key: "own-a", date: o.date, flight: car ? t("By car", "En auto") : fl(o), time: o.time, miss: !o.time, transfer: car ? "—" : t("Own transportation", "Transporte propio"), extra: car ? o.time : w ? `~${w.eta}` : "" });
      depRows.push({ key: "own-d", date: d0.date, flight: car ? t("By car", "En auto") : fl(d0), time: d0.time, miss: !d0.time, transfer: car ? "—" : t("Own transportation", "Transporte propio"), extra: "" });
    }
    const timeCell = (r0: FRow) => (r0.miss ? <span className="arr-rv-miss arr-rv-nowrap">{t("To confirm", "Por confirmar")}</span> : r0.time);

    // Activities sorted by their first date; "any day" and undated at the end
    const actRows = a.activities
      .map((x0) => {
        const act = menus.discover.flatMap((c) => c.activities).find((v) => v.title.en === x0.activity);
        const opt = act?.options.find((o) => o.en === x0.option);
        const days = x0.slots.filter((sl) => sl.date);
        return {
          id: x0.id,
          sort: x0.flexible || !days.length ? "9999" : days[0].date,
          day: x0.flexible ? t("Any day", "Cualquier día") : days.length ? shortDay(days[0].date) : t("To confirm", "Por confirmar"),
          name: opt ? (es ? opt.es : opt.en) : actName(x0),
          time: days[0]?.time ? slotTime(days[0].time, es) : "",
          people: x0.people,
          notes: [days.length > 1 ? `${t("or", "o")} ${days.slice(1).map((sl) => shortDay(sl.date)).join(", ")}` : "", x0.notes].filter(Boolean).join(" · "),
        };
      })
      .sort((p, q) => p.sort.localeCompare(q.sort));
    const celRows = [...a.celebrations].sort((p, q) => (p.date || "9999").localeCompare(q.date || "9999"));

    // Charges grouped by type, with the full list behind "See breakdown"
    const groupOf = (k: string) =>
      /^(arr|dep)-/.test(k) ? t("Airport transfers", "Traslados al aeropuerto")
      : /^(lunch|dinner|breakfast)-/.test(k) ? t("Meals by the cook", "Comidas del cocinero")
      : /^cart-/.test(k) ? t("Extra golf carts", "Carritos de golf adicionales")
      : "";
    const chargeGroups: { name: string; n: number; sum: number }[] = [];
    for (const x of charges) {
      const g = groupOf(x.key) || (es ? x.name : x.nameEn || x.name);
      const hit = chargeGroups.find((y) => y.name === g);
      if (hit) { hit.n++; hit.sum += x.cost || 0; } else chargeGroups.push({ name: g, n: 1, sum: x.cost || 0 });
    }

    return (
      <div className="arr-rv2">
        <div className="arr-rv2-main">
          {/* Main guest + group */}
          <Card icon="guest" title={t("Main guest & group", "Huésped principal y grupo")} step={1} wide>
            <div className="arr-rv-gg">
              <dl className="arr-rv-kv">
                {itL.guest.map((g) => (
                  <React.Fragment key={g.label}>
                    <dt>{g.label}</dt>
                    <dd>{g.value}</dd>
                  </React.Fragment>
                ))}
              </dl>
              <div>
                <p className="arr-rv-sub">{t(`Group · ${people.length}`, `Grupo · ${people.length}`)}{group?.note ? <span className="arr-rv-subnote"> — {group.note}</span> : null}</p>
                <ul className="arr-rv-names">
                  {people.map((p, i) => (
                    <li key={i}><span>{p.name}{personDates(p, es) && <span className="arr-rv-soft"> · {capDate(personDates(p, es))}</span>}</span>{String(p.age).trim() && <em>{p.age}</em>}</li>
                  ))}
                </ul>
                {group && <List items={[...group.items.filter((x) => !/^\d+\.\s/.test(x)), ...(baby.length ? [`${t("Baby items", "Artículos para bebé")}: ${baby.map(clean).join(" · ")}`] : [])]} />}
              </div>
            </div>
          </Card>

          {/* Arrival & departure */}
          {(arrRows.length > 0 || depRows.length > 0) && (
            <Card icon="plane" title={t("Arrival & departure", "Llegada y salida")} step={2} wide>
              <div className="arr-rv-tbl arr-rv-tfl">
                <div className="arr-rv-tr arr-rv-th">
                  <span />
                  <span>{t("Date", "Fecha")}</span>
                  <span>{t("Flight", "Vuelo")}</span>
                  <span>{t("Time", "Hora")}</span>
                  <span>{t("Transfer", "Traslado")}</span>
                  <span>{t("Villa / pickup", "Villa / recogida")}</span>
                </div>
                {arrRows.map((x, i) => (
                  <div key={`a${x.key}`} className="arr-rv-tr">
                    <span className="arr-rv-tag">{i === 0 ? t("Arrival", "Llegada") : ""}</span>
                    <span>{shortDay(x.date)}</span>
                    <span className="arr-rv-strong">{x.flight}</span>
                    <span>{timeCell(x)}</span>
                    <span>{x.transfer}</span>
                    <span>{x.extra ? t(`at the villa ${x.extra}`, `a la villa ${x.extra}`) : "—"}</span>
                    {x.note && <span className="arr-rv-trnote">{x.note}</span>}
                  </div>
                ))}
                {depRows.map((x, i) => (
                  <div key={`d${x.key}`} className="arr-rv-tr">
                    <span className="arr-rv-tag">{i === 0 ? t("Departure", "Salida") : ""}</span>
                    <span>{shortDay(x.date)}</span>
                    <span className="arr-rv-strong">{x.flight}</span>
                    <span>{timeCell(x)}</span>
                    <span>{x.transfer}</span>
                    <span>{x.extra ? t(`pickup ${x.extra}`, `recogida ${x.extra}`) : "—"}</span>
                    {x.note && <span className="arr-rv-trnote">{x.note}</span>}
                  </div>
                ))}
              </div>
              {a.lateCheckout?.want && (
                <p className="arr-rv-line mt-2"><span className="arr-rv-strong">{t("Late check-out", "Salida tardía")}</span> · {t(`until ${a.lateCheckout.time} (to be confirmed)`, `hasta las ${a.lateCheckout.time} (por confirmar)`)}</p>
              )}
            </Card>
          )}

          {/* Food & meals (unchanged) */}
          <Card icon="food" title={t("Food & meals", "Despensa y comidas")} step={3} wide>
            <div className="arr-rv-split">
              <div>
                <p className="arr-rv-sub">{t("Grocery pre-stocking", "Despensa antes de llegar")}</p>
                {a.grocery === "yes" ? (
                  <p className="arr-rv-line">
                    {t("Yes – you'll choose your groceries on our grocery page.", "Sí – eliges tu despensa en nuestra página de despensa.")}{" "}
                    <a className="arr-rv-btn" href={groceryLink} target="_blank" rel="noopener">{t("Open grocery list ↗", "Abrir lista de despensa ↗")}</a>
                  </p>
                ) : (
                  <p className="arr-rv-line">{a.grocery === "no" ? t("No, thanks", "No, gracias") : "—"}</p>
                )}
                {a.grocery === "yes" && fams.length > 0 && (
                  <p className="arr-rv-line">
                    {t("Their own list: ", "Su propia lista: ")}
                    {fams.map((f) => `${f.name} (${f.sent ? t("received", "recibida") : t("pending", "pendiente")})`).join(", ")}
                  </p>
                )}
              </div>
              <div>
                <p className="arr-rv-sub">{t("Allergies & diet", "Alergias y dieta")}</p>
                {diet.length ? <List items={diet} /> : <p className="arr-rv-muted">{t("None", "Ninguna")}</p>}
              </div>
            </div>
            {chefNotes.length > 0 && <p className="arr-rv-line mt-2"><b>{t("For the chef", "Para el chef")}:</b> {chefNotes.map(clean).join(" ")}</p>}
            {specialBreakfast(r, a) && <p className="arr-rv-line mt-2"><b>{t("Special breakfast, every morning", "Desayuno especial, todas las mañanas")}:</b> {specialBreakfast(r, a)}</p>}
            {needsJuice(r, a) && juiceText(a.juice) && <p className="arr-rv-line mt-2"><b>{t("With every breakfast", "Con cada desayuno")}:</b> {juiceText(a.juice, es)}</p>}
            {mealGroups.length > 0 && (
              <div className="arr-rv-mtable">
                <div className="arr-rv-mrow arr-rv-mhead">
                  <span />
                  <span>{t("Breakfast", "Desayuno")}</span>
                  <span>{t("Lunch", "Comida")}</span>
                  <span>{t("Dinner", "Cena")}</span>
                </div>
                {mealGroups.map(({ first: { m, b, l, d, out }, last, days }) => {
                  const one = (label: string, on: boolean, time: string, text: string, note?: string, isOut = false, few = "") =>
                    isOut ? (<span><i className="arr-rv-ml">{label} · </i><span className="arr-rv-soft">{t("Not at the villa", "Fuera de la villa")}</span></span>) :
                    on ? (<span><i className="arr-rv-ml">{label} · </i><b>{time}</b> {text}{few && <em className="arr-rv-mnote">{few}</em>}{!chef && cleanNote(note) && <em className="arr-rv-mnote">{noteText(note, es)}</em>}</span>) : (<span className="arr-rv-dash">—</span>);
                  const bText = chef ? t("Menu by the chef", "Menú del chef") : dishNames([...m.breakfast.savory, ...m.breakfast.sweet]) || (specialBreakfast(r, a) ? t("Special breakfast", "Desayuno especial") : "") || t("Fruit, juice, coffee, granola & yogurt", "Fruta, jugo, café, granola y yogurt");
                  const lText = chef ? t("Menu by the chef", "Menú del chef") : dishNames(m.lunch.dishes) || t("To be decided", "Por definir");
                  const dText = chef ? t("Menu by the chef", "Menú del chef") : dishNames(m.dinner.dishes) || t("To be decided", "Por definir");
                  return (
                    <div key={m.date} className="arr-rv-mrow">
                      <span className="arr-rv-mdate">
                        {days === 1 ? `${wd(m.date)} ${new Date(`${m.date}T12:00:00`).getDate()} ${mo(m.date)}` : `${wd(m.date)} ${new Date(`${m.date}T12:00:00`).getDate()} – ${wd(last)} ${new Date(`${last}T12:00:00`).getDate()} ${mo(last)}`}
                        {days > 1 && <small>{t(`${days} days`, `${days} días`)}</small>}
                      </span>
                      {one(t("Breakfast", "Desayuno"), b, m.breakfast.time, bText, m.breakfast.note, out.includes("breakfast"), fewOf(m.date, "breakfast"))}
                      {one(t("Lunch", "Comida"), l, m.lunch.time, lText, m.lunch.note, out.includes("lunch"), fewOf(m.date, "lunch"))}
                      {one(t("Dinner", "Cena"), d, m.dinner.time, dText, m.dinner.note, out.includes("dinner"), fewOf(m.date, "dinner"))}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Celebrations + activities */}
          {(celRows.length > 0 || actRows.length > 0) && (
            <Card icon="compass" title={t("Activities & celebrations", "Actividades y celebraciones")} step={5} wide>
              {celRows.length > 0 && (
                <div className="arr-rv-tbl arr-rv-tcel">
                  <div className="arr-rv-tr arr-rv-th">
                    <span>{t("Day", "Día")}</span>
                    <span>{t("Celebration", "Celebración")}</span>
                    <span>{t("We'll prepare", "Preparamos")}</span>
                    <span>{t("Notes", "Notas")}</span>
                  </div>
                  {celRows.map((c) => (
                    <div key={c.id} className="arr-rv-tr">
                      <span>{c.date ? shortDay(c.date) : "—"}</span>
                      <span className="arr-rv-strong">{celebrationTitle(c, es) || t("Celebration", "Celebración")}</span>
                      <span>{c.prepare.map((p) => { const k = CELEBRATION_EXTRAS.find((e) => e.key === p); return k ? (es ? k.es : k.en) : p; }).join(", ") || "—"}</span>
                      <span className="arr-rv-soft">{c.notes || "—"}</span>
                    </div>
                  ))}
                </div>
              )}
              {actRows.length > 0 && (
                <div className={`arr-rv-tbl arr-rv-tact${celRows.length ? " mt-3" : ""}`}>
                  <div className="arr-rv-tr arr-rv-th">
                    <span>{t("Day", "Día")}</span>
                    <span>{t("Activity", "Actividad")}</span>
                    <span>{t("Time", "Hora")}</span>
                    <span>{t("People", "Personas")}</span>
                    <span>{t("Notes", "Notas")}</span>
                  </div>
                  {actRows.map((x) => (
                    <div key={x.id} className="arr-rv-tr">
                      <span>{x.day}</span>
                      <span className="arr-rv-strong">{x.name}</span>
                      <span>{x.time || "—"}</span>
                      <span>{x.people || "—"}</span>
                      <span className="arr-rv-soft">{x.notes || "—"}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="arr-rv-muted mt-2">{t("Subject to availability. Your concierge will confirm dates, times and prices.", "Sujeto a disponibilidad. Tu concierge confirmará fechas, horarios y precios.")}</p>
            </Card>
          )}

          {carts.length > 0 && (
            <Card icon="cart" title={t("Golf carts", "Carritos de golf")} step={4}>
              {carts.map((s) => (
                <div key={s.title}>
                  {s.note && <p className="arr-rv-muted">{s.note}</p>}
                  <List items={s.items} />
                </div>
              ))}
            </Card>
          )}

          {notes.length > 0 && (
            <Card icon="note" title={t("Other notes", "Otras notas")} step={5} wide={carts.length === 0}>
              <p className="arr-rv-text">{notes[0].items.join("\n")}</p>
            </Card>
          )}
        </div>

        <aside className="arr-rv2-side">
          <div className="arr-rv-hero arr-rv2-hero">
            <p className="arr-rv-eyebrow">{t("Your stay", "Tu estancia")}</p>
            <p className="arr-rv-villa">{r.villa}</p>
            <p className="arr-rv-dates">{fmtDate(r.checkIn, es)} → {fmtDate(r.checkOut, es, true)}</p>
            <div className="arr-rv-stats">
              <span><b>{nights}</b>{t(nights === 1 ? "night" : "nights", nights === 1 ? "noche" : "noches")}</span>
              {people.length > 0 && <span><b>{people.length}</b>{t(people.length === 1 ? "guest" : "guests", people.length === 1 ? "huésped" : "huéspedes")}</span>}
              {mealDays.length > 0 && <span><b>{mealDays.length}</b>{t("days of meals", "días de comidas")}</span>}
              {requests > 0 && <span><b>{requests}</b>{t(requests === 1 ? "activity" : "activities", requests === 1 ? "actividad" : "actividades")}</span>}
            </div>
          </div>

          {open.length > 0 && (
            <div className="arr-rv-open">
              <p className="arr-rv-sub">{t("Still open", "Pendiente")}</p>
              <ul>{open.map((x, i) => <li key={i}>{x}</li>)}</ul>
              <p className="arr-rv-muted">{t("You can send it now or later to your concierge.", "Puedes enviarlo ahora o después a tu concierge.")}</p>
            </div>
          )}

          {charges.length > 0 && (
            <section className="arr-rv-card arr-rv-charges">
              <div className="arr-rv-head">
                <Icon d={ICONS.receipt} />
                <h2 className="arr-rv-title">{t("Estimated charges", "Cargos estimados")}</h2>
              </div>
              <div className="arr-rv-body">
                {chargeGroups.map((g) => (
                  <div key={g.name} className="arr-rv-charge">
                    <p className="arr-rv-charge-n">{g.name}{g.n > 1 && <span className="arr-rv-soft"> ({g.n})</span>}</p>
                    <span className="arr-rv-amt">{mxn(g.sum)}</span>
                  </div>
                ))}
                <div className="arr-rv-total">
                  <span>{t("Estimated total", "Total estimado")}</span>
                  <span>{mxn(total)}</span>
                </div>
                <p className="arr-rv-muted">
                  {t(`Plus ${VAT_PCT}% VAT. Groceries, activities and anything to be quoted are added when confirmed.`, `Más ${VAT_PCT}% de IVA. La despensa, las actividades y lo que esté por cotizar se suman al confirmarse.`)}
                </p>
                {charges.length > chargeGroups.length && (
                  <details className="arr-rv-break">
                    <summary>{t("See breakdown", "Ver desglose")}</summary>
                    {charges.map((x) => (
                      <div key={x.key} className="arr-rv-bline">
                        <span>{es ? x.name : x.nameEn || x.name} <span className="arr-rv-soft">· {es ? x.when : x.whenEn || x.when}</span></span>
                        <span>{mxn(x.cost || 0)}</span>
                      </div>
                    ))}
                  </details>
                )}
              </div>
            </section>
          )}

          <div className="arr-rv-confirm">{confirm}</div>
        </aside>
      </div>
    );
  };
  const stayDates = useMemo(() => datesBetween(r.checkIn, r.checkOut), [r.checkIn, r.checkOut]);
  const flightDates = useMemo(() => datesBetween(addDays(r.checkIn, -2), addDays(r.checkOut, 2)), [r.checkIn, r.checkOut]);
  const dateOpts = (list: string[]): Option[] => list.map((d) => ({ value: d, label: fmtDate(d, es) }));
  const fee = GROCERY_FEE[r.propertyType] || GROCERY_FEE.villa;
  const season = seasonFor(r.checkIn);
  const peopleNames: Option[] = [
    { value: t("Everyone", "Todos"), label: t("Everyone", "Todos") },
    ...a.people.filter((p) => p.name.trim()).map((p) => ({ value: p.name.trim(), label: p.name.trim() })),
  ];

  const STEPS = [
    t("Welcome", "Bienvenida"),
    t("Your group", "Tu grupo"),
    t("Airport transfers", "Traslados"),
    t("Meals", "Comidas"),
    t("Golf carts", "Carritos de golf"),
    t("Celebrations & activities", "Celebraciones y actividades"),
    t("Review & confirm", "Revisar y confirmar"),
  ];

  const go = (n: number) => {
    const target = Math.max(0, Math.min(STEPS.length - 1, n));
    setStepError("");
    setAskFew(false);
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Save progress on the server, so it follows the guest to another device and the concierge sees where they are
    if (r.id !== "demo" && !sent && !staff) {
      try {
        void fetch(`/api/arrival/${encodeURIComponent(r.code)}/draft`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: a, step: target, lang: es ? "es" : "en" }),
          keepalive: true,
        }).catch(() => undefined);
      } catch {
        /* ignore */
      }
    }
  };

  // What still needs filling before moving on (empty = all good)
  const missingFor = (s: number): string => {
    if (s === 0) {
      const m = a.main;
      if (!m.name.trim() || !m.phone.trim() || !m.email.trim() || !m.address.trim())
        return pm
          ? t("Please fill in all four fields. We need them to process your Club Punta Mita access cards.", "Llena los cuatro campos. Los necesitamos para tramitar tus tarjetas de acceso del Club Punta Mita.")
          : t("Please fill in all four fields.", "Llena los cuatro campos.");
      if (!/^\S+@\S+\.\S+$/.test(m.email.trim())) return t("Please check the email address.", "Revisa el correo electrónico.");
    }
    if (s === 1) {
      const rows = a.people.filter((p) => p.name.trim() || String(p.age).trim());
      if (!rows.length) return t("Please add at least one guest.", "Agrega al menos un huésped.");
      if (rows.some((p) => !p.name.trim() || !String(p.age).trim()))
        return t("Please add the name and age of every guest (or remove empty rows).", "Agrega nombre y edad de cada huésped (o quita las filas vacías).");
    }
    if (s === 2) {
      if (!a.transport) return t("Please choose Yes or No.", "Elige Sí o No.");
      if (a.transport === "yes") {
        if (!a.arrivals.length || !a.departures.length) return t("Please add at least one arrival and one departure.", "Agrega al menos una llegada y una salida.");
        const bad = [...a.arrivals, ...a.departures].some((f) =>
          f.private
            ? !f.party.trim() || !f.date || f.people < 1 || !f.vehicle
            : !f.party.trim() || !f.airline.trim() || !f.flight.trim() || !f.date || parseTime(f.time) === null || f.people < 1 || !f.vehicle
        );
        if (bad) return t("Please complete every flight: family name, airline, flight number, date, time (e.g. 3:45 pm), people and vehicle. Flying private? Choose \"Private flight\" and we'll only ask for the date.", "Completa cada vuelo: apellido, aerolínea, número de vuelo, fecha, hora (ej. 3:45 pm), personas y vehículo. ¿Vuelas en avión privado? Elige \"Vuelo privado\" y solo te pediremos la fecha.");
      }
      if (a.transport === "no") {
        const o = a.ownArrival;
        if (!a.ownMode) return t("Please tell us how you're getting to Punta Mita: by plane or by car.", "Cuéntanos cómo llegas a Punta Mita: en avión o en auto.");
        if (a.ownMode === "flight" && (o.private ? !o.date : !o.airline.trim() || !o.flight.trim() || !o.date || parseTime(o.time) === null))
          return t("Please add your arrival flight and the time it lands (e.g. 3:45 pm), so your concierge can be ready for you.", "Agrega tu vuelo de llegada y la hora en que aterriza (ej. 3:45 pm), para que tu concierge te espere.");
        if (a.ownMode === "car" && (!o.date || parseTime(o.time) === null || !a.ownDeparture.date || parseTime(a.ownDeparture.time) === null))
          return t("Please add the day and approximate time you'll arrive at the villa and when you'll leave.", "Agrega el día y la hora aproximada en que llegarás a la villa y cuándo te irás.");
      }
    }
    if (s === 3 && !a.menuLater) {
      for (const m of a.meals) {
        if (cook && mealOffered(setup, a, "breakfast") && m.date !== r.checkIn && m.breakfast.on && (missingCounts(m.breakfast.savory, savorySections) || missingCounts(m.breakfast.sweet, sweetSections)))
          return t(
            `You chose 2 breakfast dishes on ${fmtDate(m.date)}. Please tell us how many adults and children will have each one. If nobody will have one of them, tap it to remove it.`,
            `Elegiste 2 platillos de desayuno el ${fmtDate(m.date, true)}. Cuéntanos cuántos adultos y niños comerán cada uno. Si nadie comerá alguno, tócalo para quitarlo.`
          );
        if (cook && m.date !== r.checkOut)
          for (const meal of ["lunch", "dinner"] as const)
            if (mealOffered(setup, a, meal) && m[meal].on && missingCounts(m[meal].dishes, extraSections(meal)))
              return t(
                `You chose 2 dishes of the same kind for ${meal} on ${fmtDate(m.date)}. Please tell us how many adults and children will have each one. If nobody will have one of them, tap it to remove it.`,
                `Elegiste 2 platillos del mismo tipo para la ${meal === "lunch" ? "comida" : "cena"} del ${fmtDate(m.date, true)}. Cuéntanos cuántos adultos y niños comerán cada uno. Si nadie comerá alguno, tócalo para quitarlo.`
              );
      }
    }
    if (s === 3 && missingChoice()) return missingChoice();
    if (s === 5) {
      if (a.activities.some((x) => RESTAURANT_MEAL[x.activity] && !x.notes.trim()))
        return t("Please tell us which restaurant you'd like for your reservation.", "Cuéntanos qué restaurante prefieres para tu reservación.");
    }
    return "";
  };

  const next = () => {
    const miss = missingFor(step);
    if (miss && !staff) {
      setStepError(miss);
      return;
    }
    if (step === 3 && !staff && pendingFew.length) {
      setAskFew(true);
      return;
    }
    go(flow[flow.indexOf(step) + 1] ?? 6);
  };

  // Departure on check-out day after 2 pm → offer a late check-out request
  const lateDeparture = (() => {
    if (a.transport === "no" && a.ownMode === "car")
      return a.ownDeparture.date === r.checkOut && (parseTime(a.ownDeparture.time) ?? 0) > (parseTime(setup.checkOutTime) ?? 660);
    const deps: { date: string; time: string }[] = a.transport === "yes" ? a.departures : a.transport === "no" ? [a.ownDeparture] : [];
    return deps.some((d) => d.date === r.checkOut && (parseTime(d.time) ?? 0) >= lateCheckoutAfter(setup));
  })();

  const babies = a.people.filter((p) => { const v = String(p.age).trim(); const n = parseFloat(v.replace(",", ".")); return v !== "" && Number.isFinite(n) && n <= BABY_MAX_AGE; }).length;
  const kidsAges = a.people.filter((p) => { const n = parseFloat(String(p.age)); return Number.isFinite(n) && n < 8; }).map((p) => p.age);

  // ── Flights ──────────────────────────────────────────────────────────────
  const newFlight = (dep: boolean): Flight => {
    const lastName = (a.main.name.trim().split(/\s+/).pop() || "").trim();
    const people = Math.max(1, counts.total || 1);
    return {
      id: rid(),
      party: lastName,
      airline: "",
      flight: "",
      date: dep ? r.checkOut : r.checkIn,
      time: "",
      people,
      vehicle: vehicleFor(people),
      carSeats: counts.carSeats,
      boosters: counts.boosters,
      intl: true,
    };
  };
  const setFlight = (dep: boolean, id: string, patch: Partial<Flight>) =>
    up((x) => {
      const key = dep ? "departures" : "arrivals";
      return {
        ...x,
        [key]: fitRides(x[key].map((f) => {
          if (f.id !== id) return f;
          const next = { ...f, ...patch };
          if (patch.people !== undefined && patch.vehicle === undefined) next.vehicle = vehicleFor(next.people);
          return next;
        }), dep),
      };
    });
  /** One vehicle for two flights (lead = the earlier one in the list), or back to one each. */
  const setShare = (dep: boolean, id: string, lead: string | undefined) =>
    up((x) => {
      const key = dep ? "departures" : "arrivals";
      const before = x[key].find((f) => f.id === id);
      const list = x[key].map((f) => (f.id === id ? { ...f, shareWith: lead, ...(lead ? {} : { vehicle: vehicleFor(f.people) }) } : f));
      // The vehicle that was shared goes back to the size its people need
      const freed = lead ? undefined : before?.shareWith;
      return { ...x, [key]: fitRides(list.map((f) => (f.id === freed ? { ...f, vehicle: vehicleFor(rideOf(list, f, dep).people) } : f)), dep) };
    });

  /** Commercial / private switch, shared by transfer flights and own flights. */
  const privateSwitch = (isPrivate: boolean, onChange: (v: boolean) => void) => (
    <div className="arr-yesno mb-3">
      {[false, true].map((v) => (
        <button key={String(v)} type="button" className={`arr-choice${!!isPrivate === v ? " is-on" : ""}`} aria-pressed={!!isPrivate === v} onClick={() => onChange(v)}>
          {v ? t("Private flight", "Vuelo privado") : t("Commercial flight", "Vuelo comercial")}
        </button>
      ))}
    </div>
  );
  const privateHint = (
    <p className="arr-hint">
      {t(
        "No need for the tail number or exact time now. Just send them to your concierge when you have them, even on the day of the flight.",
        "No necesitas la matrícula ni la hora exacta por ahora. Mándaselas a tu concierge cuando las tengas, aunque sea el mismo día del vuelo."
      )}
    </p>
  );
  const approxTime = (dep: boolean, value: string, onChange: (v: string) => void) => (
    <Picker
      label={dep ? t("Departs around (optional)", "Sale aprox. (opcional)") : t("Lands around (optional)", "Aterriza aprox. (opcional)")}
      value={value}
      options={TIMES}
      placeholder={t("Not sure yet", "Aún no sé")}
      onChange={onChange}
    />
  );

  const flightCards = (dep: boolean) => {
    const list = dep ? a.departures : a.arrivals;
    // Several flights: which one the main guest is on (check-in and check-out follow it)
    const mainId = list.length > 1 ? mainGuestOf(list, a.main.name || r.guestName, dep ? a.mainDeparture : a.mainArrival)?.id : "";
    const mainName = a.main.name.trim() || r.guestName;
    return (
      <div className="space-y-5">
        {list.length > 1 && (
          <div className="arr-who" style={{ paddingBottom: 12 }}>
            <p className="arr-who-title">{dep ? t(`Which flight is ${mainName} leaving on?`, `¿En qué vuelo se va ${mainName}?`) : t(`Which flight is ${mainName} arriving on?`, `¿En qué vuelo llega ${mainName}?`)}</p>
            <p className="arr-who-sub">{dep ? t("We plan the check-out around the main guest.", "Planeamos el check-out según el huésped principal.") : t("We plan the check-in and welcome around the main guest.", "Planeamos el check-in y la bienvenida según el huésped principal.")}</p>
            <div className="arr-chips">
              {list.map((f, i) => (
                <button key={f.id} type="button" aria-pressed={f.id === mainId} className={`arr-chip${f.id === mainId ? " is-on" : ""}`} onClick={() => up((x) => ({ ...x, [dep ? "mainDeparture" : "mainArrival"]: f.id }))}>
                  {[dep ? t(`Departure ${i + 1}`, `Salida ${i + 1}`) : t(`Arrival ${i + 1}`, `Llegada ${i + 1}`), f.party].filter(Boolean).join(" · ")}
                </button>
              ))}
            </div>
          </div>
        )}
        {list.map((f, i) => lockOf(`${dep ? "dep" : "arr"}-${f.id}`) ? (
          <div key={f.id} className="arr-card">
            <p className="arr-card-title">{dep ? t(`Departure ${i + 1}`, `Salida ${i + 1}`) : t(`Arrival ${i + 1}`, `Llegada ${i + 1}`)}</p>
            <p className="arr-p" style={{ margin: 0 }}>
              {[capDate(fmtDate(f.date, es)), f.private ? t("Private flight", "Vuelo privado") : `${f.airline} ${f.flight}`.trim(), f.time, f.party, `${f.people} ${f.people === 1 ? t("person", "persona") : t("people", "personas")}`, leadOf(list, f, dep) ? "" : vehicleName(f.vehicle), sharedText(list, f, dep, es), noteText(f.note, es)].filter(Boolean).join(" · ")}
            </p>
            <Locked k={`${dep ? "dep" : "arr"}-${f.id}`} />
          </div>
        ) : (
          <div key={f.id} className="arr-card">
            <div className="flex items-center justify-between">
              <p className="arr-card-title">{dep ? t(`Departure ${i + 1}`, `Salida ${i + 1}`) : t(`Arrival ${i + 1}`, `Llegada ${i + 1}`)}</p>
              <button type="button" className="arr-link" onClick={() => up((x) => ({ ...x, [dep ? "departures" : "arrivals"]: fitRides(list.filter((y) => y.id !== f.id), dep) }))}>
                {t("Remove", "Quitar")}
              </button>
            </div>
            <div className="iq-field">
              <span className="iq-label">{t("Family / last name", "Familia / apellido")}</span>
              <input className="iq-input" value={f.party} onChange={(e) => setFlight(dep, f.id, { party: e.target.value })} placeholder={t("e.g. Smith", "ej. Smith")} />
            </div>
            {privateSwitch(!!f.private, (v) => setFlight(dep, f.id, { private: v }))}
            {f.private ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Picker label={t("Date", "Fecha")} value={f.date} options={dateOpts(flightDates)} placeholder={t("Select", "Elige")} onChange={(v) => setFlight(dep, f.id, { date: v })} />
                  {approxTime(dep, f.time, (v) => setFlight(dep, f.id, { time: v }))}
                </div>
                {privateHint}
              </>
            ) : (<>
            <div className="grid grid-cols-2 gap-3">
              <div className="iq-field">
                <span className="iq-label">{t("Airline", "Aerolínea")}</span>
                <input className="iq-input" value={f.airline} onChange={(e) => setFlight(dep, f.id, { airline: e.target.value })} placeholder="Delta" />
              </div>
              <div className="iq-field">
                <span className="iq-label">{t("Flight #", "Vuelo #")}</span>
                <input className="iq-input" value={f.flight} onChange={(e) => setFlight(dep, f.id, { flight: e.target.value })} placeholder="1948" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Picker label={t("Date", "Fecha")} value={f.date} options={dateOpts(flightDates)} placeholder={t("Select", "Elige")} onChange={(v) => setFlight(dep, f.id, { date: v })} />
              <div className="iq-field">
                <span className="iq-label">{dep ? t("Flight departs", "Sale el vuelo") : t("Lands at", "Llega a las")}</span>
                <input className="iq-input" value={f.time} onChange={(e) => setFlight(dep, f.id, { time: e.target.value })} placeholder="3:45 pm" />
              </div>
            </div>
            {dep && (
              <div className="arr-yesno mb-3">
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" className={`arr-choice${f.intl === v ? " is-on" : ""}`} onClick={() => setFlight(dep, f.id, { intl: v })}>
                    {v ? t("International", "Internacional") : t("Domestic (Mexico)", "Nacional")}
                  </button>
                ))}
              </div>
            )}
            {dep && pickupFor(f.time, f.intl) && rideOf(list, f, dep).members.length > 1 && (
              <p className="arr-hint">{t(`We'll pick you all up at about ${rideOf(list, f, dep).pickup}, in time for the first flight.`, `Pasaremos por todos cerca de las ${rideOf(list, f, dep).pickup}, a tiempo para el primer vuelo.`)}</p>
            )}
            {dep && pickupFor(f.time, f.intl) && rideOf(list, f, dep).members.length < 2 && (
              <p className="arr-hint">{t(`We'll pick you up at about ${pickupFor(f.time, f.intl)} (${f.intl ? 3 : 2} hours before your flight).`, `Pasaremos por ustedes cerca de las ${pickupFor(f.time, f.intl)} (${f.intl ? 3 : 2} horas antes del vuelo).`)}</p>
            )}
            </>)}
            <div className="arr-box">
              <Counter label={t("People", "Personas")} value={f.people} min={1} onChange={(n) => setFlight(dep, f.id, { people: n })} />
              <Counter label={t("Car seats", "Sillas de auto")} sub={t("Under 4", "Menores de 4")} value={f.carSeats} onChange={(n) => setFlight(dep, f.id, { carSeats: n })} />
              <Counter label={t("Booster seats", "Elevadores")} sub={t("Ages 4–7", "4 a 7 años")} value={f.boosters} onChange={(n) => setFlight(dep, f.id, { boosters: n })} />
            </div>
            {(() => {
              const lead = leadOf(list, f, dep);
              const options = shareOptions(list, f, dep).filter((x) => x.id === lead?.id || !lockOf(`${dep ? "dep" : "arr"}-${x.id}`));
              if (!options.length) return null;
              // How long each group would wait if this flight shared with x
              const waitsWith = (x: Flight) => { const trial = list.map((y) => (y.id === f.id ? { ...y, shareWith: x.id } : y)); return rideWaits(trial, trial.find((y) => y.id === f.id)!, dep); };
              return (
                <div className="arr-who" style={{ paddingBottom: 12, marginTop: 14 }}>
                  <p className="arr-who-title">
                    {options.some((x) => waitsWith(x).every((w) => w.mins <= SHARE_CLOSE))
                      ? dep ? t("These flights leave close together", "Estos vuelos salen casi a la misma hora") : t("These flights land close together", "Estos vuelos llegan casi a la misma hora")
                      : t("Would you like to share one vehicle?", "¿Quieren compartir un solo vehículo?")}
                  </p>
                  <p className="arr-who-sub">
                    {dep
                      ? t("Go together and pay for only one vehicle. Everyone leaves the villa in time for the first flight.", "Vayan juntos y paguen un solo vehículo. Todos salen de la villa a tiempo para el primer vuelo.")
                      : t("Go together and pay for only one vehicle. The driver comes for the last flight, so whoever lands first waits inside the airport.", "Vayan juntos y paguen un solo vehículo. El chofer llega para el último vuelo, así que quienes lleguen primero esperan dentro del aeropuerto.")}
                  </p>
                  <div className="arr-chips">
                    {options.map((x) => {
                      const on = lead?.id === x.id;
                      const total = rideOf(list, x, dep).members.filter((m) => m.id !== f.id).reduce((n, m) => n + m.people, 0) + f.people;
                      const v = VEHICLES.find((k) => k.key === vehicleFor(total))!;
                      const n = list.findIndex((k) => k.id === x.id) + 1;
                      const who = x.party.trim() || (dep ? t(`Departure ${n}`, `Salida ${n}`) : t(`Arrival ${n}`, `Llegada ${n}`));
                      return (
                        <button key={x.id} type="button" aria-pressed={on} className={`arr-chip${on ? " is-on" : ""}`} onClick={() => setShare(dep, f.id, x.id)}>
                          {t(`Share one with ${who}`, `Compartir con ${who}`)} · {v.name} · {mxn(v.mxn)}
                        </button>
                      );
                    })}
                    <button type="button" aria-pressed={!lead} className={`arr-chip${!lead ? " is-on" : ""}`} onClick={() => lead && setShare(dep, f.id, undefined)}>
                      {t("Our own vehicle", "Vehículo aparte")}
                    </button>
                  </div>
                  {options.flatMap((x) => waitsWith(x).map((w) => {
                    const n = list.findIndex((k) => k.id === w.flight.id) + 1;
                    const who = w.flight.party.trim() || (dep ? t(`Departure ${n}`, `Salida ${n}`) : t(`Arrival ${n}`, `Llegada ${n}`));
                    return (
                      <p key={`${x.id}-${w.flight.id}`} className="arr-who-sub" style={{ margin: "8px 0 0" }}>
                        <b>{dep
                          ? t(`${who} would be at the airport about ${w.text} earlier than needed.`, `${who} llegaría al aeropuerto cerca de ${w.text} antes de lo necesario.`)
                          : t(`${who} would wait at the airport about ${w.text}.`, `${who} esperaría en el aeropuerto cerca de ${w.text}.`)}</b>
                      </p>
                    );
                  }))}
                </div>
              );
            })()}
            {leadOf(list, f, dep) ? (
              <p className="arr-hint">
                {t("No extra charge here:", "Sin cargo aquí:")} {sharedText(list, f, dep, es)}{dep ? "" : ` · ${waitText(list, f, es)}`}.
              </p>
            ) : (<>
            {rideOf(list, f, dep).members.length > 1 && (
              <p className="arr-hint" style={{ marginTop: 14 }}>
                {t("This vehicle is", "Este vehículo va")} {sharedText(list, f, dep, es)}{dep ? "" : ` · ${waitText(list, f, es)}`}.
              </p>
            )}
            <Picker
              label={t("Vehicle", "Vehículo")}
              value={f.vehicle}
              placeholder={t("Select", "Elige")}
              options={VEHICLES.filter((v) => rideOf(list, f, dep).members.length < 2 || v.seats >= rideOf(list, f, dep).people).map((v) => ({ value: v.key, label: `${v.name} · ${t("up to", "hasta")} ${v.seats} · ${mxn(v.mxn)}` }))}
              onChange={(v) => setFlight(dep, f.id, { vehicle: v as Flight["vehicle"] })}
            />
            </>)}
            <NoteBox
              label={t("Notes for this transfer (optional)", "Notas para este traslado (opcional)")}
              value={f.note}
              placeholder={dep ? t("e.g. golf bags, stop on the way to the airport…", "ej. bolsas de golf, parada camino al aeropuerto…") : t("e.g. stop at Costco or the supermarket on the way…", "ej. parada en Costco o en el supermercado de camino…")}
              onChange={(v) => setFlight(dep, f.id, { note: v })}
            />
            <p className="arr-hint" style={{ margin: "0 0 4px" }}>
              {t("Any stop on the way has an additional cost, depending on how long it takes. Your concierge will confirm the price.", "Cualquier parada en el camino tiene un costo adicional, según el tiempo que tome. Tu concierge te confirmará el precio.")}
            </p>
          </div>
        ))}
        <button type="button" className="arr-add" onClick={() => up((x) => ({ ...x, [dep ? "departures" : "arrivals"]: [...list, newFlight(dep)] }))}>
          + {dep ? t("Add a departure", "Agregar una salida") : t("Add an arrival", "Agregar una llegada")}
        </button>
        {list.length === 0 && <p className="arr-hint">{t("If your group flies in on different flights, add one for each.", "Si su grupo llega en vuelos distintos, agrega uno por cada vuelo.")}</p>}
      </div>
    );
  };

  const ownFlightFields = (which: "ownArrival" | "ownDeparture") => {
    const o = a[which];
    const set = (patch: Partial<OwnFlight>) => up((x) => ({ ...x, [which]: { ...x[which], ...patch } }));
    const dep = which === "ownDeparture";
    return (
      <div className="arr-card">
        <p className="arr-card-title">{dep ? t("Your departure flight", "Tu vuelo de salida") : t("Your arrival flight", "Tu vuelo de llegada")}</p>
        {privateSwitch(!!o.private, (v) => set({ private: v }))}
        {o.private ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Picker label={t("Date", "Fecha")} value={o.date} options={dateOpts(flightDates)} placeholder={t("Select", "Elige")} onChange={(v) => set({ date: v })} />
              {approxTime(dep, o.time, (v) => set({ time: v }))}
            </div>
            {privateHint}
          </>
        ) : (<>
        <div className="grid grid-cols-2 gap-3">
          <div className="iq-field"><span className="iq-label">{t("Airline", "Aerolínea")}</span>
            <input className="iq-input" value={o.airline} onChange={(e) => set({ airline: e.target.value })} placeholder="Delta" /></div>
          <div className="iq-field"><span className="iq-label">{t("Flight #", "Vuelo #")}</span>
            <input className="iq-input" value={o.flight} onChange={(e) => set({ flight: e.target.value })} placeholder="1948" /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Picker label={t("Date", "Fecha")} value={o.date} options={dateOpts(flightDates)} placeholder={t("Select", "Elige")} onChange={(v) => set({ date: v })} />
          <div className="iq-field"><span className="iq-label">{dep ? t("Flight departs", "Sale el vuelo") : t("Lands at", "Aterriza a las")}</span>
            <input className="iq-input" value={o.time} onChange={(e) => set({ time: e.target.value })} placeholder="3:45 pm" /></div>
        </div>
        {dep && (
          <div className="arr-yesno mb-3">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" className={`arr-choice${o.intl === v ? " is-on" : ""}`} onClick={() => set({ intl: v })}>
                {v ? t("International", "Internacional") : t("Domestic (Mexico)", "Nacional")}
              </button>
            ))}
          </div>
        )}
        </>)}
        {!dep && villaArrivalWindow(o.time) && (
          <p className="arr-note">
            {t(
              `You should reach the villa at about ${villaArrivalWindow(o.time)!.eta}. Your concierge will be waiting for you from ${villaArrivalWindow(o.time)!.from} to ${villaArrivalWindow(o.time)!.to}.`,
              `Deberías llegar a la villa cerca de las ${villaArrivalWindow(o.time)!.eta}. Tu concierge te esperará de ${villaArrivalWindow(o.time)!.from} a ${villaArrivalWindow(o.time)!.to}.`
            )}
          </p>
        )}
      </div>
    );
  };

  // ── Submit ───────────────────────────────────────────────────────────────
  // Concierge: applies the changes now (no name, checkbox or required fields; the guest gets a copy only if ticked)
  const applyAsConcierge = async () => {
    if (!a.main.name.trim()) {
      setError("Falta el nombre del huésped principal (paso 1).");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/arrival/${encodeURIComponent(r.id === "demo" ? "demo" : r.code)}/concierge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: withFew(a), lang: es ? "es" : "en", notifyGuest }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.status === 401) {
        setError("Tu sesión del panel terminó. Entra otra vez al panel y vuelve a abrir la guía desde ahí.");
        return;
      }
      if (!res.ok || !json.ok) throw new Error();
      setApplied(true);
      setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 50);
    } catch {
      setError("No se pudieron aplicar los cambios. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setSending(false);
    }
  };

  const submit = async () => {
    if (staff) return applyAsConcierge();
    for (const s0 of opened ? flow.slice(0, -1) : [0, 1, 2, 5]) {
      const miss = missingFor(s0);
      if (miss) {
        setError(`${STEPS[s0]}: ${miss}`);
        return;
      }
    }
    if ((!opened || mealsOpened) && missingChoice()) {
      setError(`${STEPS[3]}: ${missingChoice()}`);
      return;
    }
    // The group or the dishes changed after the Meals step: ask here too
    if (pendingFew.length && (!opened || mealsOpened)) {
      setAskFew(true);
      setError(t("Please check the meals below before sending.", "Revisa las comidas de abajo antes de enviar."));
      return;
    }
    if (!a.main.name.trim() || !a.confirmName.trim() || !a.confirmed) {
      setError(t("Please type your name and tick the box to confirm.", "Escribe tu nombre y marca la casilla para confirmar."));
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/arrival/${encodeURIComponent(r.id === "demo" ? "demo" : r.code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: withFew(a), lang: es ? "es" : "en", sections: opened || undefined, locked: locked.map((x) => x.key) }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; demo?: boolean; error?: string; kept?: boolean };
      if (json.error === "closed") {
        setError(t(`Your guide closed on ${closeBy}. Please send your changes to your concierge by WhatsApp or email.`, `Tu guía cerró el ${closeBy}. Mándale tus cambios a tu concierge por WhatsApp o correo.`));
        return;
      }
      if (json.error === "sections") {
        setError(t("Your changes were not sent: your concierge just changed which sections you can edit. Please reload this page, or message your concierge.", "Tus cambios no se enviaron: tu concierge acaba de cambiar las secciones que puedes editar. Vuelve a cargar esta página o escríbele a tu concierge."));
        return;
      }
      if (!res.ok || !json.ok) throw new Error();
      setKept(!!json.kept);
      try {
        window.localStorage.removeItem(KEY);
      } catch {
        /* ignore */
      }
      setSent(json.demo ? "demo" : "ok");
      setJustSent(true);
      setTimeout(() => window.scrollTo({ top: 0 }), 50);
    } catch {
      setError(t("We couldn't send it. Please check your connection and try again.", "No se pudo enviar. Revisa tu conexión e intenta de nuevo."));
    } finally {
      setSending(false);
    }
  };

  if (!loaded) return <div className="min-h-[60vh]" />;

  // Erase everything on this device and start from step 1
  // (the details from the reservation, like name and dates, stay pre-filled)
  const startOver = () => {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    setA(blankAnswers(r));
    setStep(0);
    setStepError("");
    setError("");
    setConfirmReset(false);
    setSent("");
    setTimeout(() => window.scrollTo({ top: 0 }), 50);
  };

  const resetBox = confirmReset && (
    <div className="arr-card arr-reset" role="alertdialog" aria-live="polite">
      <p className="arr-p">{t("Erase all your answers and start the arrival guide from the beginning?", "¿Borrar todas tus respuestas y empezar la guía de llegada desde el principio?")}</p>
      <div className="arr-reset-actions">
        <button type="button" className="arr-primary" onClick={startOver}>{t("Yes, start over", "Sí, empezar de nuevo")}</button>
        <button type="button" className="arr-link" onClick={() => setConfirmReset(false)}>{t("Cancel", "Cancelar")}</button>
      </div>
    </div>
  );

  // ── Closed (5 days before arrival): changes go through the concierge ──
  if (closed) {
    return (
      <div className="mr-villa gro-details arr-wrap">
        {partner && <MexicanReserveBand es={es} full />}
        <p className="arr-eyebrow">{r.villa}</p>
        <h1 className="arr-h1">{t("Your arrival guide is closed", "Tu guía de llegada ya está cerrada")}</h1>
        <p className="arr-p">
          {r.submittedAt
            ? t(
                `Your concierge has everything ready for your arrival. The guide closed on ${closeBy}, 5 days before your arrival. For any change, just message your concierge.`,
                `Tu concierge ya tiene todo listo para tu llegada. La guía cerró el ${closeBy}, 5 días antes de tu llegada. Para cualquier cambio, escríbele a tu concierge.`
              )
            : t(
                `The guide closed on ${closeBy}, 5 days before your arrival. Please message your concierge with your flights and anything you'd like for your stay.`,
                `La guía cerró el ${closeBy}, 5 días antes de tu llegada. Escríbele a tu concierge con tus vuelos y lo que quieras para tu estancia.`
              )}
        </p>
        <a className="arr-primary arr-btn-link" href={waLink} target="_blank" rel="noopener">{t("Message my concierge on WhatsApp", "Escribirle a mi concierge por WhatsApp")}</a>
        <p className="arr-hint">concierge@beyondtravelingmx.com</p>
      </div>
    );
  }

  const keptNote = kept && (
    <p className="arr-warn" role="alert">
      {t("One of the services you changed was confirmed by your concierge while you were editing, so that one stayed as it was. To change it, ", "Tu concierge confirmó uno de los servicios que cambiaste mientras editabas, así que ese se quedó como estaba. Para cambiarlo, ")}
      <a className="underline underline-offset-2" href={waLink} target="_blank" rel="noopener">{t("message your concierge", "escríbele a tu concierge")}</a>.
    </p>
  );

  // ── Closed guide with some sections opened by the concierge ──
  if (sent && opened) {
    return (
      <div className="mr-villa gro-details arr-wrap">
        {partner && <MexicanReserveBand es={es} full />}
        <p className="arr-eyebrow">{r.villa}</p>
        <h1 className="arr-h1">{justSent ? t("Thank you!", "¡Gracias!") : t("Make your changes", "Haz tus cambios")}</h1>
        <p className="arr-p">
          {justSent
            ? sent === "demo"
              ? t("This is the demo link, so nothing was saved.", "Este es el enlace de prueba, así que no se guardó nada.")
              : t(`Your concierge has your changes. If you need to change anything else, you can do it here until ${closeBy}.`, `Tu concierge ya tiene tus cambios. Si necesitas cambiar algo más, puedes hacerlo aquí hasta el ${closeBy}.`)
            : t(`Your concierge opened these sections of your guide until ${closeBy}. Everything else stays as you sent it.`, `Tu concierge abrió estas secciones de tu guía hasta el ${closeBy}. Todo lo demás se queda como lo enviaste.`)}
        </p>
        {keptNote}
        <div className="arr-reqs">
          {GUIDE_SECTIONS.filter((x) => opened.includes(x.key)).map((x) => (
            <div key={x.key} className="arr-req">
              <p className="arr-req-title">{es ? x.es : x.en}</p>
              <div className="arr-req-actions">
                <button type="button" className="arr-link" style={{ minHeight: 44 }} aria-label={`${t("Change", "Cambiar")}: ${es ? x.es : x.en}`} onClick={() => { setSent(""); setStep(x.step); setTimeout(() => window.scrollTo({ top: 0 }), 50); }}>{t("Change", "Cambiar")}</button>
              </div>
            </div>
          ))}
        </div>
        {!justSent && <p className="arr-hint">{t("When you finish, tap “Send my changes to my concierge” on the last page. Until then, nothing changes.", "Al terminar, toca “Enviar mis cambios a mi concierge” en la última página. Hasta entonces, no cambia nada.")}</p>}
        <button type="button" className={justSent ? "arr-choice" : "arr-primary"} onClick={() => { setSent(""); setStep(flow[0]); setTimeout(() => window.scrollTo({ top: 0 }), 50); }}>
          {justSent ? t("Change something else", "Cambiar algo más") : t("Start", "Empezar")}
        </button>
        <p className="arr-hint" style={{ marginTop: 20 }}>
          {t("For any other change, ", "Para cualquier otro cambio, ")}
          <a className="underline underline-offset-2" href={waLink} target="_blank" rel="noopener">{t("message your concierge", "escríbele a tu concierge")}</a>.
        </p>
      </div>
    );
  }

  // ── Thank you ────────────────────────────────────────────────────────────
  if (sent) {
    return (
      <div className="mr-villa gro-details arr-wrap">
        {partner && <MexicanReserveBand es={es} full />}
        <p className="arr-eyebrow">{r.villa}</p>
        <h1 className="arr-h1">{t("Thank you!", "¡Gracias!")}</h1>
        <p className="arr-p">
          {sent === "demo"
            ? t("This is the demo link, so nothing was saved. On a real reservation link, your concierge receives everything right away.", "Este es el enlace de prueba, así que no se guardó nada. En un enlace real, tu concierge recibe todo al instante.")
            : t("Your concierge has your details and will prepare your itinerary. You can come back to this link at any time to make changes.", "Tu concierge ya tiene tus datos y preparará tu itinerario. Puedes volver a este enlace cuando quieras para hacer cambios.")}
        </p>
        {keptNote}
        {sent === "ok" && pendingItems(r, a).length > 0 && (() => {
          const pend = pendingItems(r, a);
          return (
            <div className="arr-card arr-later">
              <p className="arr-card-title">{t("Still to decide", "Pendiente")}</p>
              <ul className="arr-later-list">
                {pend.includes("menu") && <li>{t(`The menu: choose the dishes ${laterBy}`, `El menú: elige los platillos ${laterBy}`)}</li>}
                {pend.includes("activities") && <li>{t(`Celebrations & activities: add them ${laterBy}`, `Celebraciones y actividades: agrégalas ${laterBy}`)}</li>}
              </ul>
              <p className="arr-hint">{t("We'll send you a reminder. When your group is ready, come back to this link.", "Te enviaremos un recordatorio. Cuando tu grupo esté listo, vuelve a este enlace.")}</p>
              <div className="arr-later-actions">
                {pend.includes("menu") && (
                  <button type="button" className="arr-choice" onClick={() => { up((x) => ({ ...x, menuLater: false })); setSent(""); setStep(3); setTimeout(() => window.scrollTo({ top: 0 }), 50); }}>
                    {t("Choose the menu now", "Elegir el menú ahora")}
                  </button>
                )}
                {pend.includes("activities") && (
                  <button type="button" className="arr-choice" onClick={() => { setSent(""); setStep(5); setTimeout(() => window.scrollTo({ top: 0 }), 50); }}>
                    {t("Add activities now", "Agregar actividades ahora")}
                  </button>
                )}
              </div>
            </div>
          )
        })()}
        <button type="button" className="arr-primary" onClick={() => { setSent(""); setStep(STEPS.length - 1); }}>
          {t("Review or change my answers", "Revisar o cambiar mis respuestas")}
        </button>
        {!confirmReset && (
          <button type="button" className="arr-link arr-reset-link" onClick={() => setConfirmReset(true)}>
            {t("Start again from the beginning", "Empezar de nuevo desde el principio")}
          </button>
        )}
        {resetBox}
      </div>
    );
  }

  const last = step === STEPS.length - 1;

  return (
    <div className={`mr-villa gro-details arr-wrap${last ? " arr-wide" : ""}`}>
      {/* Concierge mode: only for the signed-in team, never shown to the guest */}
      {concierge && (
        <div className="arr-staff" role="note">
          <p className="arr-staff-title">Modo concierge · {concierge.email}</p>
          {applied ? (
            <p className="arr-staff-text">
              <b>Cambios aplicados ✓</b> Ya están en el panel. Puedes seguir editando y volver a aplicar.{" "}
              <a href={concierge.panel}>Volver a la renta en el panel →</a>
            </p>
          ) : (
            <p className="arr-staff-text">
              El huésped no ve esta barra. Puedes cambiar todo, aunque la guía esté cerrada o un servicio ya esté confirmado, y sin llenar los campos obligatorios.
              Al final, usa <b>“Aplicar cambios del concierge”</b>. <a href={concierge.panel}>Volver al panel</a>
            </p>
          )}
        </div>
      )}
      {/* Progress */}
      <div className="arr-progress">
        <div className="flex items-center justify-between">
          <span className="arr-step-label">{t(`Step ${flow.indexOf(step) + 1} of ${flow.length}`, `Paso ${flow.indexOf(step) + 1} de ${flow.length}`)} · {STEPS[step]}</span>
          {!opened && <button type="button" className="arr-link arr-reset-link" onClick={() => setConfirmReset((v) => !v)}>
            ↺ {t("Start over", "Empezar de nuevo")}
          </button>}
        </div>
        <div className="arr-bar"><div style={{ width: `${((flow.indexOf(step) + 1) / flow.length) * 100}%` }} /></div>
        {opened ? (
          <p className="arr-note">
            {t(
              `You can change: ${openedNames}, until ${closeBy}. Your changes are sent when you tap “Send my changes to my concierge” at the end.`,
              `Puedes cambiar: ${openedNames}, hasta el ${closeBy}. Tus cambios se envían cuando tocas “Enviar mis cambios a mi concierge” al final.`
            )}
          </p>
        ) : r.submittedAt && r.id !== "demo" ? (
          <p className="arr-note">
            {t(
              `You already sent your guide. If you change anything, tap “Send my changes” at the end so your concierge receives them. You can make changes until ${closeBy}; after that, just message your concierge.`,
              `Ya enviaste tu guía. Si cambias algo, al final toca “Enviar mis cambios” para que tu concierge los reciba. Puedes hacer cambios hasta el ${closeBy}; después, escríbele a tu concierge.`
            )}
          </p>
        ) : step === 0 && (
          <p className="arr-note">
            {t(`You can send and change your guide until ${closeBy}. After that, any change goes through your concierge.`, `Puedes enviar y cambiar tu guía hasta el ${closeBy}. Después, cualquier cambio se hace con tu concierge.`)}
          </p>
        )}
        {resetBox}
      </div>

      {/* 0 · Welcome */}
      {partner && <MexicanReserveBand es={es} full={step === 0} />}
      {step === 0 && (
        <section>
          {photo && (
            <div className="arr-photo">
              <Image
                src={`${photo}?w=1240&h=700&fit=crop&auto=format`}
                alt={r.villa}
                fill
                sizes="(max-width: 660px) 100vw, 620px"
                className="object-cover"
                priority
              />
            </div>
          )}
          <p className="arr-eyebrow">{t("Arrival guide", "Guía de llegada")}</p>
          <h1 className="arr-h1">{t(`Welcome, ${a.main.name.split(" ")[0] || ""}`, `Te damos la bienvenida, ${a.main.name.split(" ")[0] || ""}`)}</h1>
          <div className="arr-card arr-stay">
            <p className="arr-card-title">{r.villa}</p>
            <p className="arr-p">{fmtDate(r.checkIn, es, true)} → {fmtDate(r.checkOut, es, true)}</p>
            <p className="arr-hint" style={{ marginTop: 2 }}>
              {t(`Check-in from ${setup.checkInTime} · Check-out by ${setup.checkOutTime}`, `Entrada desde las ${setup.checkInTime} · Salida a más tardar a las ${setup.checkOutTime}`)}
            </p>
          </div>
          <p className="arr-p">
            {t(
              `A few short steps so we can prepare everything for your arrival: your group, flights, ${setup.kitchen === "none" ? "groceries" : "meals"}${pm ? ", golf carts" : ""} and anything you'd like to celebrate or book. It takes about 5 minutes, and your progress is saved on this device.`,
              `Unos pasos cortos para preparar todo para tu llegada: tu grupo, vuelos, ${setup.kitchen === "none" ? "despensa" : "comidas"}${pm ? ", carritos de golf" : ""} y lo que quieras celebrar o reservar. Toma unos 5 minutos y tu avance se guarda en este dispositivo.`
            )}
          </p>
          <p className="arr-note">
            {pm
              ? t("All four fields are required: we need them to process your Club Punta Mita access cards.", "Los cuatro campos son obligatorios: los necesitamos para tramitar tus tarjetas de acceso del Club Punta Mita.")
              : t("All four fields are required, so your concierge can reach you and prepare your stay.", "Los cuatro campos son obligatorios, para que tu concierge pueda contactarte y preparar tu estancia.")}
          </p>
          <div className="iq-field"><span className="iq-label">{t("Main guest name", "Nombre del huésped principal")}</span>
            <input className="iq-input" value={a.main.name} onChange={(e) => up((x) => ({ ...x, main: { ...x.main, name: e.target.value } }))} autoComplete="name" /></div>
          <div className="iq-field"><span className="iq-label">{t("Mobile phone (WhatsApp)", "Celular (WhatsApp)")}</span>
            <input className="iq-input" type="tel" value={a.main.phone} onChange={(e) => up((x) => ({ ...x, main: { ...x.main, phone: e.target.value } }))} autoComplete="tel" placeholder="+1 555 123 4567" /></div>
          <div className="iq-field"><span className="iq-label">Email</span>
            <input className="iq-input" type="email" value={a.main.email} onChange={(e) => up((x) => ({ ...x, main: { ...x.main, email: e.target.value } }))} autoComplete="email" /></div>
          <div className="iq-field"><span className="iq-label">{t("Home address", "Dirección")}</span>
            <input className="iq-input" value={a.main.address} onChange={(e) => up((x) => ({ ...x, main: { ...x.main, address: e.target.value } }))} autoComplete="street-address" /></div>
        </section>
      )}

      {/* 1 · Group */}
      {step === 1 && (
        <section>
          <h1 className="arr-h1">{t("Who's coming?", "¿Quiénes vienen?")}</h1>
          <p className="arr-p">
            {pm
              ? t("Add everyone in your group with their age. We use it for the Club Punta Mita access cards and car seats.", "Agrega a todas las personas del grupo con su edad. La usamos para las tarjetas de acceso del Club Punta Mita y las sillas de auto.")
              : t("Add everyone in your group with their age. We use it to prepare the villa and for car seats.", "Agrega a todas las personas del grupo con su edad. La usamos para preparar la villa y para las sillas de auto.")}
          </p>
          <div className="space-y-3">
            {a.people.map((p, i) => (
              <div key={i} className="arr-person">
                <input className="iq-input" value={p.name} placeholder={t(`Guest ${i + 1} name`, `Nombre del huésped ${i + 1}`)} onChange={(e) => up((x) => ({ ...x, people: x.people.map((q, j) => (j === i ? { ...q, name: e.target.value } : q)) }))} />
                <input className="iq-input arr-age" inputMode="decimal" value={p.age} placeholder={t("Age", "Edad")} onChange={(e) => up((x) => ({ ...x, people: x.people.map((q, j) => (j === i ? { ...q, age: e.target.value } : q)) }))} />
                <button type="button" className="arr-x" aria-label={t("Remove", "Quitar")} onClick={() => up((x) => ({ ...x, people: x.people.filter((_, j) => j !== i) }))}>×</button>
              </div>
            ))}
          </div>
          <button type="button" className="arr-add" onClick={() => up((x) => ({ ...x, people: [...x.people, { name: "", age: "" }] }))}>+ {t("Add a guest", "Agregar huésped")}</button>
          <p className="arr-hint">{t("For babies under 1 year old, write 0.", "Para bebés menores de 1 año, escribe 0.")}</p>

          {a.people.filter((p) => p.name.trim()).length > 1 && (
            <div className="arr-card mt-4" id="arr-part">
              <p className="arr-card-title">{t("Is someone staying only part of the trip?", "¿Alguien se queda solo parte del viaje?")}</p>
              <p className="arr-p">{t("Tell us their dates and we'll count them only in the meals when they're at the villa.", "Dinos sus fechas y solo los contaremos en las comidas de los días que estén en la villa.")}</p>
              {a.people.map((p, i) => {
                if (!p.from && !p.to) return null;
                const from = p.from || r.checkIn, to = p.to || r.checkOut;
                const set = (d: { from: string; to: string }) => up((x) => ({ ...x, people: x.people.map((q, j) => (j === i ? { ...q, ...d } : q)) }));
                return (
                  <div key={i} className="arr-who">
                    <div className="flex items-center justify-between">
                      <p className="arr-who-title">{p.name.trim() || t(`Guest ${i + 1}`, `Huésped ${i + 1}`)}</p>
                      <button type="button" className="arr-link" style={{ minHeight: 44, background: "none" }} aria-label={t(`${p.name} stays the whole trip`, `${p.name} se queda todo el viaje`)} onClick={() => up((x) => ({ ...x, people: x.people.map((q, j) => { if (j !== i) return q; const { from: _f, to: _t, ...rest } = q; void _f; void _t; return rest; }) }))}>{t("Stays the whole trip", "Se queda todo el viaje")}</button>
                    </div>
                    <div className="arr-who-counters">
                      <Picker label={t("Arrives", "Llega")} value={from} options={dateOpts(stayDates.slice(0, -1))} placeholder={t("Select", "Elige")} onChange={(v) => set({ from: v, to: to > v ? to : addDays(v, 1) })} />
                      <Picker label={t("Leaves", "Se va")} value={to} options={dateOpts(stayDates.filter((d) => d > from))} placeholder={t("Select", "Elige")} onChange={(v) => set({ from, to: v })} />
                    </div>
                  </div>
                );
              })}
              {addPart || somePart ? (
                a.people.some((p) => p.name.trim() && !p.from && !p.to) && (
                  <Picker
                    key={`add-${partKey}`}
                    label={somePart ? t("Someone else?", "¿Alguien más?") : t("Who?", "¿Quién?")}
                    value=""
                    options={a.people.map((p, i) => ({ value: String(i), label: p.name.trim(), hide: !p.name.trim() || !!p.from || !!p.to })).filter((o) => !o.hide).map(({ value, label }) => ({ value, label }))}
                    placeholder={t("Select guest", "Elige huésped")}
                    onChange={(v) => up((x) => ({ ...x, people: x.people.map((q, j) => (String(j) === v ? { ...q, from: r.checkIn, to: r.checkOut } : q)) }))}
                  />
                )
              ) : (
                <button type="button" className="arr-choice" onClick={() => setAddPart(true)}>{t("Yes, add their dates", "Sí, agregar sus fechas")}</button>
              )}
            </div>
          )}

          {babies > 0 && (
            <div className="arr-card mt-4">
              <p className="arr-card-title">{babies === 1 ? t("Traveling with a baby or toddler?", "¿Viajas con un bebé o niño pequeño?") : t("Traveling with babies or toddlers?", "¿Viajas con bebés o niños pequeños?")}</p>
              <p className="arr-p">
                {t(
                  "Tell us what you'll need so it's ready in the villa when you arrive. Many families only remember the crib at bedtime!",
                  "Cuéntanos qué vas a necesitar para tenerlo listo en la villa cuando llegues. ¡Muchas familias se acuerdan de la cuna hasta la hora de dormir!"
                )}
              </p>
              <div className="arr-chips">
                {BABY_ITEMS.map((b) => {
                  const on = (a.babyItems || []).includes(b.key);
                  return (
                    <button
                      key={b.key}
                      type="button"
                      className={`arr-chip${on ? " is-on" : ""}`}
                      aria-pressed={on}
                      onClick={() => up((x) => ({ ...x, babyItems: on ? (x.babyItems || []).filter((k) => k !== b.key) : [...(x.babyItems || []), b.key] }))}
                    >
                      {es ? b.es : b.en}
                    </button>
                  );
                })}
              </div>
              <div className="iq-field mt-3">
                <span className="iq-label">{t("Anything else for the little ones? (optional)", "¿Algo más para los pequeños? (opcional)")}</span>
                <input
                  className="iq-input"
                  value={a.babyNotes || ""}
                  onChange={(e) => up((x) => ({ ...x, babyNotes: e.target.value }))}
                  placeholder={t("e.g. 2 cribs, baby gate for the stairs, diapers size 3", "ej. 2 cunas, reja para la escalera, pañales etapa 3")}
                />
              </div>
              <p className="arr-hint">{t("Subject to availability. Your concierge will confirm.", "Sujeto a disponibilidad. Tu concierge te confirmará.")}</p>
            </div>
          )}

          <div className="arr-card arr-summary">
            <p><b>{counts.total}</b> {counts.total === 1 ? t("guest", "huésped") : t("guests", "huéspedes")}: {counts.adults} {t("over 13", "mayores de 13")} · {counts.children} {t("ages 5–13", "de 5 a 13")} · {counts.under5} {t("under 5", "menores de 5")}</p>
            {pm && (<>
            <p className="mt-2">
              {t("Club Punta Mita access cards", "Tarjetas de acceso Club Punta Mita")}: <b>≈ USD {accessFeeUsd(a.people).toFixed(2)}</b>
            </p>
            <p className="arr-hint">
              {t(
                `USD ${ACCESS_FEE.adultUsd} per guest over 13 and USD ${ACCESS_FEE.childUsd} per child 5–13, plus ${ACCESS_FEE.servicePct}% service and ${ACCESS_FEE.vatPct}% VAT. Includes beach clubs, golf course, gym and racquet center (food and green fees not included). Your concierge will send a payment link in MXN.`,
                `USD ${ACCESS_FEE.adultUsd} por huésped mayor de 13 y USD ${ACCESS_FEE.childUsd} por niño de 5 a 13, más ${ACCESS_FEE.servicePct}% de servicio y ${ACCESS_FEE.vatPct}% de IVA. Incluye beach clubs, campo de golf, gimnasio y centro de raqueta (consumos y green fees no incluidos). Tu concierge te enviará un link de pago en MXN.`
              )}
            </p>
            </>)}
            {counts.unknown > 0 && <p className="arr-warn">{t("Please add an age for every guest.", "Agrega la edad de cada huésped.")}</p>}
          </div>
        </section>
      )}

      {/* 2 · Transfers */}
      {step === 2 && (
        <section>
          <h1 className="arr-h1">{t("Airport transfers (to and from)", "Traslados desde y hacia el aeropuerto")}</h1>
          {policy}
          <p className="arr-question">{t("Would you like private transportation to and from the airport?", "¿Quieres transporte privado desde y hacia el aeropuerto?")}</p>
          <YesNo value={a.transport} onChange={(v) => up((x) => ({ ...x, transport: v, arrivals: v === "yes" && !x.arrivals.length ? [newFlight(false)] : x.arrivals, departures: v === "yes" && !x.departures.length ? [newFlight(true)] : x.departures }))} yes={t("Yes, please", "Sí, por favor")} no={t("No, thanks", "No, gracias")} />
          {a.transport === "yes" && (
            <>
              <p className="arr-rates-title">{t("Rates per vehicle", "Tarifas por vehículo")}</p>
              <div className="arr-vehicles">
                {VEHICLES.map((v) => (
                  <div key={v.key} className="arr-vehicle">
                    <p className="arr-vehicle-name">{v.name}</p>
                    <p className="arr-vehicle-seats">{t(`Up to ${v.seats} guests`, `Hasta ${v.seats} personas`)}</p>
                    <p className="arr-vehicle-price">{mxn(v.mxn)}</p>
                  </div>
                ))}
              </div>
              <p className="arr-hint arr-vehicles-note" style={{ marginBottom: 18 }}>
                {t("Prices are one way. Car seats and booster seats at no extra cost. You'll choose the vehicle for each flight below.", "Precios por trayecto. Sillas de auto y elevadores sin costo. Eliges el vehículo para cada vuelo aquí abajo.")}
              </p>
              {kidsAges.length > 0 && (
                <p className="arr-note">
                  {t(
                    `You're traveling with children (ages ${kidsAges.join(", ")}). We recommend a car seat for children under 4 and a booster seat for ages 4–7. We've added them below; adjust if needed.`,
                    `Viajas con niños (edades ${kidsAges.join(", ")}). Recomendamos silla de auto para menores de 4 años y elevador de 4 a 7 años. Ya los agregamos abajo; ajústalos si hace falta.`
                  )}
                </p>
              )}
              <h2 className="arr-h2">{t("Arrivals", "Llegadas")}</h2>
              {flightCards(false)}
              <h2 className="arr-h2">{t("Departures", "Salidas")}</h2>
              <p className="arr-note">{t(`Check-out is at ${setup.checkOutTime} at the latest. We recommend leaving Punta Mita 3 hours before an international flight and 2 hours before a domestic flight.`, `La salida es a más tardar a las ${setup.checkOutTime}. Recomendamos salir de Punta Mita 3 horas antes de un vuelo internacional y 2 horas antes de uno nacional.`)}</p>
              {flightCards(true)}
            </>
          )}
          {a.transport === "no" && (
            <div className="mt-5 space-y-4">
              <p className="arr-p">{t("No problem. How are you getting to Punta Mita?", "Sin problema. ¿Cómo llegas a Punta Mita?")}</p>
              <div className="arr-yesno">
                {([["flight", t("By plane", "En avión")], ["car", t("By car", "En auto")]] as const).map(([k, label]) => (
                  <button key={k} type="button" className={`arr-choice${a.ownMode === k ? " is-on" : ""}`} onClick={() => up((x) => ({ ...x, ownMode: k }))}>{label}</button>
                ))}
              </div>
              {a.ownMode === "flight" && (
                <>
                  <p className="arr-p">{t("Please tell us your arrival flight so we can estimate when you'll reach the villa and have your concierge waiting for you.", "Cuéntanos tu vuelo de llegada para calcular a qué hora llegarás a la villa y que tu concierge te espere.")}</p>
                  {ownFlightFields("ownArrival")}
                  <p className="arr-note">{t(`Check-out is at ${setup.checkOutTime} at the latest. We recommend leaving Punta Mita 3 hours before an international flight and 2 hours before a domestic flight.`, `La salida es a más tardar a las ${setup.checkOutTime}. Recomendamos salir de Punta Mita 3 horas antes de un vuelo internacional y 2 horas antes de uno nacional.`)}</p>
                  {ownFlightFields("ownDeparture")}
                </>
              )}
              {a.ownMode === "car" && (
                <>
                  <div className="arr-card">
                    <p className="arr-card-title">{t("Your arrival", "Tu llegada")}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Picker label={t("Date", "Fecha")} value={a.ownArrival.date} options={dateOpts(flightDates)} placeholder={t("Select", "Elige")} onChange={(v) => up((x) => ({ ...x, ownArrival: { ...x.ownArrival, date: v } }))} />
                      <Picker label={t("Arrival at the villa (approx.)", "Llegada a la villa (aprox.)")} value={a.ownArrival.time} options={TIMES} placeholder="4:00 pm" onChange={(v) => up((x) => ({ ...x, ownArrival: { ...x.ownArrival, time: v } }))} />
                    </div>
                    {carArrivalWindow(a.ownArrival.time) && (
                      <p className="arr-note">
                        {t(
                          `Your concierge will be waiting for you from ${carArrivalWindow(a.ownArrival.time)!.from} to ${carArrivalWindow(a.ownArrival.time)!.to}. If your plans change on the road, just send them a message.`,
                          `Tu concierge te esperará de ${carArrivalWindow(a.ownArrival.time)!.from} a ${carArrivalWindow(a.ownArrival.time)!.to}. Si cambia tu hora en el camino, solo mándale un mensaje.`
                        )}
                      </p>
                    )}
                  </div>
                  <div className="arr-card">
                    <p className="arr-card-title">{t("Your departure", "Tu salida")}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Picker label={t("Date", "Fecha")} value={a.ownDeparture.date} options={dateOpts(flightDates)} placeholder={t("Select", "Elige")} onChange={(v) => up((x) => ({ ...x, ownDeparture: { ...x.ownDeparture, date: v } }))} />
                      <Picker label={t("Leaving the villa", "Salida de la villa")} value={a.ownDeparture.time} options={TIMES} placeholder="11:00 am" onChange={(v) => up((x) => ({ ...x, ownDeparture: { ...x.ownDeparture, time: v } }))} />
                    </div>
                    <p className="arr-hint">{t(`Check-out is at ${setup.checkOutTime} at the latest.`, `La salida es a más tardar a las ${setup.checkOutTime}.`)}</p>
                  </div>
                </>
              )}
            </div>
          )}
          {lateDeparture && (
            <div className="arr-card mt-5">
              <p className="arr-card-title">{t("Late check-out", "Salida tardía")}</p>
              <label className="arr-toggle">
                <input type="checkbox" checked={a.lateCheckout.want} onChange={(e) => up((x) => ({ ...x, lateCheckout: { ...x.lateCheckout, want: e.target.checked } }))} />
                <span>{a.transport === "no" && a.ownMode === "car"
                    ? t(`Check-out is at ${setup.checkOutTime}. Would you like to request a late check-out?`, `La salida es a las ${setup.checkOutTime}. ¿Quieres solicitar una salida tardía?`)
                    : t("Your flight leaves in the afternoon. Would you like to request a late check-out?", "Tu vuelo sale por la tarde. ¿Quieres solicitar una salida tardía?")}</span>
              </label>
              {a.lateCheckout.want && (
                <div className="mt-3">
                  <Picker label={t("Until", "Hasta")} value={a.lateCheckout.time} options={TIMES.slice(24, 41)} placeholder="1:00 pm" onChange={(v) => up((x) => ({ ...x, lateCheckout: { ...x.lateCheckout, time: v } }))} />
                  <p className="arr-hint">{t("This is a request: it depends on the next guests' arrival and isn't guaranteed. Your concierge will confirm.", "Es una solicitud: depende de la llegada de los siguientes huéspedes y no está garantizada. Tu concierge te confirmará.")}</p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3 · Meals */}
      {step === 3 && (
        <section>
          <h1 className="arr-h1">{t("Meals", "Comidas")}</h1>

          {!opened && (<>
          <h2 className="arr-h2">{t("Grocery pre-stocking", "Despensa antes de tu llegada")}</h2>
          <p className="arr-p">{t(`We shop and stock the villa before you arrive. Service fee: ${mxn(fee.mxn)} + ${fee.pct}% of the store receipts; groceries are charged at the end of your stay.`, `Hacemos las compras y llenamos la despensa antes de que llegues. Tarifa: ${mxn(fee.mxn)} + ${fee.pct}% de los tickets; la despensa se cobra al final de tu estancia.`)}</p>
          <YesNo value={a.grocery} onChange={(v) => up((x) => ({ ...x, grocery: v }))} yes={t("Yes, I'd like that", "Sí, me interesa")} no={t("No, thanks", "No, gracias")} />
          {a.grocery === "yes" && (
            <div className="arr-card mt-4">
              <p className="arr-p">{t("Choose your groceries on our grocery page. It opens in a new tab, so you won't lose your progress here.", "Elige tu despensa en nuestra página de despensa. Se abre en otra pestaña, así no pierdes lo que llevas aquí.")}</p>
              <a
                className="arr-primary arr-btn-link"
                href={`${es ? "/es" : ""}/groceries?code=${encodeURIComponent(r.code)}&name=${encodeURIComponent(a.main.name)}&villa=${encodeURIComponent(r.villa)}&arrival=${r.checkIn}`}
                target="_blank"
                rel="noopener"
              >
                {t("Open the grocery list ↗", "Abrir la lista de despensa ↗")}
              </a>
              <p className="arr-hint">{t(`Prefer to do it later? No problem: just send it by ${fmtDate(addDays(r.checkIn, -GROCERY_DEADLINE_DAYS), es)} so we have time to shop.`, `¿Prefieres hacerlo después? Sin problema: solo mándala a más tardar el ${fmtDate(addDays(r.checkIn, -GROCERY_DEADLINE_DAYS), es)} para tener tiempo de comprar.`)}</p>
              <GroceryFamilies code={r.code} villa={r.villa} list={fams} setList={setFams} es={es} closed={closed} staff={staff} />
            </div>
          )}
          </>)}
          {(opened || r.submittedAt) && !askFew && pendingFew.length > 0 && (
            <div className="arr-note" role="status">
              <b>{t(`Your group is ${counts.total} people.`, `Tu grupo es de ${counts.total} personas.`)}</b>{" "}
              {t("In these meals, not everyone has a dish:", "En estas comidas, no todos tienen platillo:")}
              {fewList}
              {partHint}
            </div>
          )}

          <h2 className="arr-h2">{t("Allergies & diet", "Alergias y dieta")}</h2>
          <div className="space-y-4">
            {a.diet.map((d) => (
              <div key={d.id} className="arr-card">
                <div className="flex items-center justify-between">
                  <p className="arr-card-title">{d.who || t("Who?", "¿Quién?")}</p>
                  <button type="button" className="arr-link" onClick={() => up((x) => ({ ...x, diet: x.diet.filter((y) => y.id !== d.id) }))}>{t("Remove", "Quitar")}</button>
                </div>
                <Picker value={d.who} options={peopleNames} placeholder={t("Select guest", "Elige huésped")} onChange={(v) => up((x) => ({ ...x, diet: x.diet.map((y) => (y.id === d.id ? { ...y, who: v } : y)) }))} />
                <div className="arr-chips">
                  {DIET_TAGS.map((tag) => {
                    const on = d.tags.includes(tag.key);
                    return (
                      <button key={tag.key} type="button" className={`arr-chip${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => up((x) => ({ ...x, diet: x.diet.map((y) => (y.id === d.id ? { ...y, tags: on ? y.tags.filter((k) => k !== tag.key) : [...y.tags, tag.key] } : y)) }))}>
                        {es ? tag.es : tag.en}
                      </button>
                    );
                  })}
                </div>
                <input className="iq-input mt-3" value={d.notes} placeholder={t("Other details (optional)", "Otros detalles (opcional)")} onChange={(e) => up((x) => ({ ...x, diet: x.diet.map((y) => (y.id === d.id ? { ...y, notes: e.target.value } : y)) }))} />
              </div>
            ))}
          </div>
          <button type="button" className="arr-add" onClick={() => up((x) => ({ ...x, diet: [...x.diet, { id: rid(), who: "", tags: [], notes: "" }] }))}>+ {t("Add an allergy or diet", "Agregar alergia o dieta")}</button>

          {chef && (<>
            <h2 className="arr-h2" id="arr-chef">{t("Your menu with the chef", "Tu menú con el chef")}</h2>
            <p className="arr-p">
              {t(
                "Your villa has a professional chef who designs the menu for your group, so you don't pick dishes. This is how it works:",
                "Tu villa tiene un chef profesional que diseña el menú para tu grupo, así que no tienes que elegir platillos. Así funciona:"
              )}
            </p>
            <ol className="arr-howto">
              <li><strong>{t("Tell the chef what you like", "Cuéntale al chef qué les gusta")}</strong>{t(" in the box below.", " en el recuadro de aquí abajo.")}</li>
              <li><strong>{t("Choose the days and times", "Elige los días y horarios")}</strong>{t(" of each meal further down. You can add a note for a specific day there too.", " de cada comida más abajo. Ahí también puedes dejar una nota para un día en especial.")}</li>
              <li><strong>{t("The chef plans the menu", "El chef planea el menú")}</strong>{t(" with your tastes, allergies and diets.", " con sus gustos, alergias y dietas.")}</li>
            </ol>
            {setup.menuUrl && (
              <a className="arr-primary arr-btn-link mb-4" href={setup.menuUrl} target="_blank" rel="noopener noreferrer">
                {t("See the chef's menu for ideas ↗", "Ver el menú del chef para inspirarte ↗")}
              </a>
            )}
            <label className="iq-label" htmlFor="arr-chef-notes">{t("What does your group like?", "¿Qué le gusta a tu grupo?")}</label>
            <textarea
              id="arr-chef-notes"
              className="iq-input"
              rows={4}
              value={a.chefNotes || ""}
              placeholder={t("e.g. Mexican seafood, lots of fresh fish, a pasta night for the kids, nothing too spicy…", "ej. mariscos mexicanos, mucho pescado fresco, una noche de pasta para los niños, nada muy picante…")}
              onChange={(e) => up((x) => ({ ...x, chefNotes: e.target.value }))}
            />
            <p className="arr-hint">{t("Optional. You can leave it blank and the chef will suggest a menu.", "Opcional. Si lo dejas en blanco, el chef te propondrá un menú.")}</p>
          </>)}

          {setup.kitchen === "none" && (
            <div className="arr-note mt-6">
              {t(
                "Meal preparation isn't included at this villa. Your concierge can recommend private chefs and restaurants, just ask in the notes at the end.",
                "La preparación de comidas no está incluida en esta villa. Tu concierge puede recomendarte chefs privados y restaurantes; pídelo en las notas al final."
              )}
            </div>
          )}

          {cook && (!opened || a.menuLater) && (mealIncluded(setup, "breakfast") || ldIncluded.length > 0 || offerExtra) && (
            <div className="arr-card arr-later" id="arr-menu-later">
              <p className="arr-card-title">{t("Still deciding the menu with your group?", "¿Todavía están decidiendo el menú con tu grupo?")}</p>
              <p className="arr-p">
                {t(
                  `No problem. Choose the days and times of each meal below and finish your guide now. You can pick the dishes later, ${laterBy}, from this same link. We'll send you a reminder.`,
                  `No hay problema. Elige abajo los días y horarios de cada comida y termina tu guía ahora. Pueden elegir los platillos después, ${laterBy}, desde este mismo enlace. Te enviaremos un recordatorio.`
                )}
              </p>
              <label className="arr-toggle">
                <input type="checkbox" checked={!!a.menuLater} onChange={(e) => up((x) => ({ ...x, menuLater: e.target.checked }))} />
                <span>{t("We'll choose the dishes later", "Elegiremos los platillos después")}</span>
              </label>
              <div className="arr-later-actions">
                <button
                  type="button"
                  className="arr-choice"
                  onClick={() =>
                    shareWithGroup(
                      `${siteBase}/villa-dining-menu`,
                      t(`We're choosing the menu for our stay at ${r.villa}. Take a look and tell me which dishes you'd like:`, `Estamos eligiendo el menú para nuestra estancia en ${r.villa}. Échale un ojo y dime qué platillos se te antojan:`)
                    )
                  }
                >
                  {t("Share the menu with my group", "Compartir el menú con mi grupo")}
                </button>
                <a className="arr-link" href={`${es ? "/es" : ""}/villa-dining-menu`} target="_blank" rel="noopener">{t("See the full menu ↗", "Ver el menú completo ↗")}</a>
              </div>
            </div>
          )}

          {mealIncluded(setup, "breakfast") && (<>
          <h2 className="arr-h2" id="arr-breakfast">{t("Breakfast", "Desayuno")}</h2>
          {chef ? (
            <p className="arr-p">{t("Breakfast prepared by the chef is included (groceries are charged separately). Just choose the mornings and the time; the chef plans the menu.", "El desayuno preparado por el chef está incluido (la despensa se cobra aparte). Solo elige las mañanas y la hora; el chef planea el menú.")}</p>
          ) : (<>
          <p className="arr-p">{t("Breakfast preparation is included (groceries are charged separately). It always comes with fresh fruit, juice, coffee, granola and yogurt. For each morning, choose up to 2 savory and 2 sweet dishes.", "La preparación del desayuno está incluida (la despensa se cobra aparte). Siempre incluye fruta fresca, jugo, café, granola y yogurt. Para cada mañana, elige hasta 2 platillos salados y 2 dulces.")}</p>
          {!a.menuLater && <p className="arr-hint">{t("Tap a photo to choose a dish, or tap “i” to see what it is.", "Toca una foto para elegir un platillo, o toca la “i” para ver de qué se trata.")}</p>}
          {cook && (
            <div className="arr-who" style={{ paddingBottom: 12 }}>
              <label className="arr-notebox" style={{ margin: 0 }}>
                <span className="arr-who-title" style={{ display: "block" }}>{t("Would you like something that's not on our menu? (optional)", "¿Prefieres algo que no está en nuestro menú? (opcional)")}</span>
                <span className="arr-who-sub" style={{ display: "block" }}>
                  {t(
                    "Write everything you'd like for breakfast, including fruit, drinks and favorite brands, and we'll prepare it every morning. You can skip the menu below, or add dishes on specific days.",
                    "Escribe todo lo que quieres para desayunar, con fruta, bebidas y tus marcas favoritas, y lo preparamos todas las mañanas. Puedes saltarte el menú de abajo o agregar platillos en días específicos."
                  )}
                </span>
                <textarea
                  className="iq-input"
                  rows={4}
                  maxLength={BREAKFAST_REQUEST_MAX}
                  value={a.breakfastRequest || ""}
                  placeholder={t("e.g. eggs, bacon, bagels, oatmeal, Greek yogurt, berries, coffee and orange juice", "ej. huevos, tocino, bagels, avena, yogurt griego, frutos rojos, café y jugo de naranja")}
                  onChange={(e) => up((x) => ({ ...x, breakfastRequest: e.target.value || undefined }))}
                />
              </label>
              {a.breakfastRequest?.trim() && <p className="arr-who-sub" style={{ margin: "8px 0 0" }}>{t("Some brands may not be available here. Your concierge will tell you and suggest something similar.", "Es posible que algunas marcas no se consigan aquí. Tu concierge te avisará y te propondrá algo parecido.")}</p>}
            </div>
          )}
          {cook && needsJuice(r, a) && (
            <div className="arr-who" style={{ paddingBottom: 12 }}>
              <div className="arr-opts" style={{ margin: 0 }} role="group" aria-label={t("Juice for breakfast", "Jugo para el desayuno")}>
                <p className="arr-opts-label">
                  <b>{t("Which juice would you like with breakfast during your stay?", "¿Qué jugo prefieres con el desayuno durante tu estancia?")}</b>
                  <span className={juiceText(a.juice) ? "" : "is-open"}>{juiceText(a.juice) ? "✓" : t("Choose one or both", "Elige uno o ambos")}</span>
                </p>
                <div className="arr-chips">
                  {JUICES.map((y) => {
                    const on = (a.juice || []).includes(y.key);
                    const label = t(y.en, y.es);
                    return (
                      <button key={y.key} type="button" aria-pressed={on} className={`arr-chip${on ? " is-on" : ""}`} onClick={() => up((x) => ({ ...x, juice: on ? (x.juice || []).filter((k) => k !== y.key) : [...(x.juice || []), y.key] }))}>
                        {label.charAt(0).toUpperCase() + label.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          </>)}
          {breakfastIdx.length > 0 && (() => {
            const pos = Math.min(bDay, breakfastIdx.length - 1);
            const i = breakfastIdx[pos];
            const m = a.meals[i];
            const prev = pos > 0 ? a.meals[breakfastIdx[pos - 1]] : null;
            const next = pos < breakfastIdx.length - 1 ? a.meals[breakfastIdx[pos + 1]] : null;
            return (
              <>
                <DayTabs
                  days={breakfastIdx.map((j) => a.meals[j].date)}
                  active={pos}
                  onPick={setBDay}
                  es={es}
                  status={(k) => {
                    const b = a.meals[breakfastIdx[k]].breakfast;
                    return !b.on ? "off" : chef || a.menuLater || specialBreakfast(r, a) || b.savory.length || b.sweet.length ? "done" : "";
                  }}
                />
                <div className="arr-card">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="arr-card-title" style={{ marginBottom: 0 }}>{fmtDate(m.date, es)}</p>
                  </div>
                  <div className="mt-3">
                    <MealWhere breakfast title={t("Breakfast", "Desayuno")} on={m.breakfast.on} out={!!m.breakfast.out} t={t} onPick={(v) => setMeal(i, (x) => ({ ...x, breakfast: { ...x.breakfast, on: v, out: !v } }))} />
                  </div>
                  {prev && prev.breakfast.on && (prev.breakfast.savory.length > 0 || prev.breakfast.sweet.length > 0) && (
                    <button
                      type="button"
                      className="arr-copy"
                      onClick={() => setMeal(i, (x) => ({ ...x, breakfast: { ...prev.breakfast, note: x.breakfast.note, savory: prev.breakfast.savory.map((p) => ({ ...p })), sweet: prev.breakfast.sweet.map((p) => ({ ...p })) } }))}
                    >
                      {t(`Same as ${fmtDate(prev.date, es)}`, `Igual que el ${fmtDate(prev.date, es)}`)}
                    </button>
                  )}
                  {(() => {
                    // Copy this morning to every other morning that's still empty
                    const empty = breakfastIdx.filter((j) => j !== i && a.meals[j].breakfast.on && !a.meals[j].breakfast.savory.length && !a.meals[j].breakfast.sweet.length);
                    if (!m.breakfast.on || (!m.breakfast.savory.length && !m.breakfast.sweet.length) || !empty.length) return null;
                    return (
                      <button
                        type="button"
                        className="arr-copy"
                        onClick={() =>
                          up((x) => ({
                            ...x,
                            meals: x.meals.map((y, j) =>
                              empty.includes(j)
                                ? { ...y, breakfast: { ...y.breakfast, time: m.breakfast.time, savory: m.breakfast.savory.map((p) => ({ ...p })), sweet: m.breakfast.sweet.map((p) => ({ ...p })) } }
                                : y
                            ),
                          }))
                        }
                      >
                        {t(`Copy to the ${empty.length} remaining ${empty.length === 1 ? "day" : "days"}`, `Copiar a ${empty.length === 1 ? "el día que falta" : `los ${empty.length} días que faltan`}`)}
                      </button>
                    );
                  })()}
                  {m.breakfast.on && (
                    <div className="mt-3">
                      <Picker label={t("Time", "Hora")} value={m.breakfast.time} options={TIMES.slice(TIMES.findIndex((o) => o.value === BREAKFAST_EARLIEST), 22)} placeholder="9:00 am" onChange={(v) => setMeal(i, (x) => ({ ...x, breakfast: { ...x.breakfast, time: v } }))} />
                      {cook && a.menuLater && <p className="arr-hint">{t("Dishes: you'll choose them later.", "Platillos: los eligen después.")}</p>}
                      {cook && !a.menuLater && (<>
                      <DishGrid key={`${m.date}-savory`} sections={savorySections} picks={m.breakfast.savory} part={partAt(m.date, "breakfast")} group={eatersAt(m.date, "breakfast")} t={t} onChange={(p) => setMeal(i, (x) => ({ ...x, breakfast: { ...x.breakfast, savory: p } }))} />
                      <DishGrid key={`${m.date}-sweet`} sections={sweetSections} picks={m.breakfast.sweet} part={partAt(m.date, "breakfast")} group={eatersAt(m.date, "breakfast")} t={t} onChange={(p) => setMeal(i, (x) => ({ ...x, breakfast: { ...x.breakfast, sweet: p } }))} />
                      </>)}
                      {cook && (
                        <NoteBox
                          line
                          label={t(`Notes for breakfast on ${fmtDate(m.date)} (optional)`, `Notas para el desayuno del ${capDate(fmtDate(m.date, true))} (opcional)`)}
                          value={m.breakfast.note}
                          placeholder={t("e.g. two people will eat later, set the table outside…", "ej. dos personas desayunan más tarde, poner la mesa afuera…")}
                          onChange={(v) => setMeal(i, (x) => ({ ...x, breakfast: { ...x.breakfast, note: v } }))}
                        />
                      )}
                      {chef && (
                        <DayNote
                          label={t("Note for the chef (optional)", "Nota para el chef (opcional)")}
                          value={dayNote(m.date, "b")}
                          placeholder={t("e.g. something light, chilaquiles, early breakfast before golf…", "ej. algo ligero, chilaquiles, desayuno temprano antes del golf…")}
                          onChange={(v) => setDayNote(m.date, "b", v)}
                        />
                      )}
                    </div>
                  )}
                  <div className="arr-day-nav">
                    {prev ? (
                      <button type="button" className="arr-day-nav-btn" onClick={() => goDay(setBDay, pos - 1, "arr-breakfast")}>← {fmtDate(prev.date, es)}</button>
                    ) : <span />}
                    {next && (
                      <button type="button" className="arr-day-nav-btn is-next" onClick={() => goDay(setBDay, pos + 1, "arr-breakfast")}>{t("Next day", "Siguiente día")}: {fmtDate(next.date, es)} →</button>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
          </>)}

          {(ldIncluded.length > 0 || offerExtra) && (<>
          <h2 className="arr-h2" id="arr-extra">
            {ldIncluded.length === 1
              ? ldIncluded[0] === "lunch" ? t("Lunch at the villa", "Comida en la villa") : t("Dinner at the villa", "Cena en la villa")
              : t("Lunch & dinner at the villa", "Comida y cena en la villa")}
          </h2>
          {ldIncluded.length > 0 && (
            <p className="arr-p">
              {t(
                `${ldIncluded.length === 2 ? "Lunch and dinner" : ldIncluded[0] === "lunch" ? "Lunch" : "Dinner"} preparation by the ${chef ? "chef" : "cook"} is included (groceries are charged separately). ${chef ? "Just choose the time for each day; the chef plans the menu." : "Choose the time and dishes for each day."} Going out some days? Choose “Eating out / not needed” and you won't need to pick dishes.`,
                `La preparación de ${ldIncluded.length === 2 ? "comida y cena" : ldIncluded[0] === "lunch" ? "la comida" : "la cena"} por ${chef ? "el chef" : "el cocinero"} está incluida (la despensa se cobra aparte). ${chef ? "Solo elige el horario de cada día; el chef planea el menú." : "Elige el horario y los platillos de cada día."} ¿Algún día van a salir? Elige “Comemos fuera / no la necesitamos” y no tendrán que elegir platillos.`
              )}
            </p>
          )}
          {offerExtra && (<>
            <p className="arr-p">
              {(() => {
                const other = ldIncluded.length === 1 ? (ldIncluded[0] === "lunch" ? t("dinner", "cena") : t("lunch", "comida")) : t("lunch or dinner", "comida o cena");
                const who = chef ? t("The chef", "El chef") : ldIncluded.length || mealIncluded(setup, "breakfast") ? t("Our cook", "Nuestro cocinero") : t("A cook", "Un cocinero");
                const price = extraPrice != null
                  ? t(`${mxn(extraPrice)} per service`, `${mxn(extraPrice)} por servicio`) + (extraPrice === MEAL_PREP.mxn ? t(` for up to ${MEAL_PREP.upToGuests} guests`, ` para hasta ${MEAL_PREP.upToGuests} personas`) : "")
                  : t("price to be confirmed by your concierge", "precio por confirmar con tu concierge");
                return t(`${who} can also prepare ${other}: ${price}, plus groceries.`, `${who} también puede preparar ${other}: ${price}, más la despensa.`);
              })()}
            </p>
            <YesNo value={a.extraMeals} onChange={(v) => up((x) => ({ ...x, extraMeals: v }))} yes={t("Yes, I'd like that", "Sí, me interesa")} no={t("No, thanks", "No, gracias")} />
          </>)}
          </>)}
          {(ldIncluded.length > 0 || (offerExtra && a.extraMeals === "yes")) && extraIdx.length > 0 && (() => {
            const pos = Math.min(lDay, extraIdx.length - 1);
            const i = extraIdx[pos];
            const m = a.meals[i];
            const prev = pos > 0 ? a.meals[extraIdx[pos - 1]] : null;
            const next = pos < extraIdx.length - 1 ? a.meals[extraIdx[pos + 1]] : null;
            return (
              <div className="mt-4">
                {cook && !a.menuLater && <p className="arr-hint">{t("For each meal, choose up to 2 of each: starters & sides, salads, main dishes (children's dishes count as main dishes) and desserts.", "Para cada comida o cena, elige hasta 2 de cada uno: entradas y guarniciones, ensaladas, platos fuertes (los platillos para niños cuentan como platos fuertes) y postres.")}</p>}
                <DayTabs
                  days={extraIdx.map((j) => a.meals[j].date)}
                  active={pos}
                  onPick={setLDay}
                  es={es}
                  status={(k) => {
                    const mm = a.meals[extraIdx[k]];
                    const offered = (["lunch", "dinner"] as const).filter((ml) => mealOffered(setup, a, ml));
                    const at = offered.filter((ml) => mm[ml].on);
                    // Every included meal "eating out": the day is planned too
                    if (!at.length) return offered.some((ml) => mealIncluded(setup, ml) && mm[ml].out) ? "done" : "";
                    return at.some((ml) => chef || a.menuLater || mm[ml].dishes.length) ? "done" : "";
                  }}
                />
                <div className="arr-card">
                  <p className="arr-card-title">{fmtDate(m.date, es)}</p>
                  {prev && (prev.lunch.on || prev.dinner.on || prev.lunch.out || prev.dinner.out) && (
                    <button
                      type="button"
                      className="arr-copy"
                      style={{ marginTop: 0 }}
                      onClick={() =>
                        setMeal(i, (x) => ({
                          ...x,
                          lunch: { ...prev.lunch, note: x.lunch.note, dishes: prev.lunch.dishes.map((p) => ({ ...p })) },
                          dinner: { ...prev.dinner, note: x.dinner.note, dishes: prev.dinner.dishes.map((p) => ({ ...p })) },
                        }))
                      }
                    >
                      {t(`Same as ${fmtDate(prev.date, es)}`, `Igual que el ${fmtDate(prev.date, es)}`)}
                    </button>
                  )}
                  {(["lunch", "dinner"] as const).filter((meal) => mealOffered(setup, a, meal)).map((meal) => (
                    <div key={meal} className="arr-meal">
                      {lockOf(`${meal}-${m.date}`) && mealsOpened && cook && m[meal].on ? (
                        <>
                          <p className="arr-card-title" style={{ marginBottom: 2 }}>
                            {meal === "lunch" ? t("Lunch", "Comida") : t("Dinner", "Cena")} · {m[meal].time}
                          </p>
                          <p className="arr-hint" style={{ margin: 0 }}>{t("🔒 The day and time are already confirmed. You can adjust the dishes.", "🔒 El día y la hora ya están confirmados. Puedes ajustar los platillos.")}</p>
                          <DishGrid key={`${m.date}-${meal}`} sections={extraSections(meal)} picks={m[meal].dishes} part={partAt(m.date, meal)} group={eatersAt(m.date, meal)} t={t} onChange={(p) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], dishes: p } }))} />
                          <NoteBox line label={t("Notes (optional)", "Notas (opcional)")} value={m[meal].note} placeholder={t("e.g. kids eat earlier, birthday dinner, not spicy…", "ej. los niños comen antes, cena de cumpleaños, sin picante…")} onChange={(v) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], note: v } }))} />
                        </>
                      ) : lockOf(`${meal}-${m.date}`) ? (
                        <>
                          <p className="arr-card-title" style={{ marginBottom: 2 }}>
                            {meal === "lunch" ? t("Lunch", "Comida") : t("Dinner", "Cena")} · {m[meal].time}
                          </p>
                          {m[meal].dishes.length > 0 && <p className="arr-hint" style={{ margin: 0 }}>{m[meal].dishes.map((p) => { const o = extraSections(meal).flatMap((x) => x.options).find((x) => x.value === p.dish); return o ? t(o.label, o.labelEs || o.label) : p.dish; }).join(", ")}</p>}
                          {(cleanNote(m[meal].note) || m[meal].dishes.some((p) => cleanNote(p.note) || choicesText(p, es))) && <p className="arr-hint" style={{ margin: 0 }}>{[...m[meal].dishes.filter((p) => cleanNote(p.note) || choicesText(p, es)).map((p) => `${chosenName(p, es) || dishLabel(p.dish)}: ${[choicesText(p, es), cleanNote(p.note)].filter(Boolean).join("; ")}`), noteText(m[meal].note, es)].filter(Boolean).join(" · ")}</p>}
                          <Locked k={`${meal}-${m.date}`} />
                        </>
                      ) : (<>
                      {mealIncluded(setup, meal) ? (<>
                        <MealWhere
                          title={`${meal === "lunch" ? t("Lunch", "Comida") : t("Dinner", "Cena")} · ${t("included", "incluida")}`}
                          on={m[meal].on}
                          out={!!m[meal].out}
                          t={t}
                          onPick={(v) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], on: v, out: !v } }))}
                        />
                        {!m[meal].on && m[meal].out && (
                          <p className="arr-hint" style={{ margin: "8px 0 0" }}>
                            {a.activities.some((x) => RESTAURANT_MEAL[x.activity] === meal && x.slots.some((sl) => sl.date === m.date))
                              ? t("✓ You asked us for a restaurant reservation.", "✓ Ya nos pediste una reservación en restaurante.")
                              : opened && !opened.includes("activities")
                              ? t("Want us to book a restaurant? Message your concierge.", "¿Quieres que reservemos un restaurante? Escríbele a tu concierge.")
                              : t("Want us to book a restaurant? You can ask for it in “Celebrations & activities”, a couple of steps ahead.", "¿Quieres que reservemos un restaurante? Pídelo en “Celebraciones y actividades”, un par de pasos adelante.")}
                          </p>
                        )}
                      </>) : (
                      <label className="arr-toggle">
                        <input type="checkbox" checked={m[meal].on} onChange={(e) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], on: e.target.checked } }))} />
                        <span>
                          {meal === "lunch" ? t("Lunch", "Comida") : t("Dinner", "Cena")}
                        </span>
                      </label>
                      )}
                      {m[meal].on && (
                        <div className="mt-2">
                          <Picker label={t("Time", "Hora")} value={m[meal].time} options={meal === "lunch" ? TIMES.slice(20, 40) : TIMES.slice(44, 64)} placeholder={meal === "lunch" ? "2:00 pm" : "7:30 pm"} onChange={(v) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], time: v } }))} />
                          {cook && a.menuLater && <p className="arr-hint">{t("Dishes: you'll choose them later.", "Platillos: los eligen después.")}</p>}
                          {cook && !a.menuLater && <DishGrid key={`${m.date}-${meal}`} sections={extraSections(meal)} picks={m[meal].dishes} part={partAt(m.date, meal)} group={eatersAt(m.date, meal)} t={t} onChange={(p) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], dishes: p } }))} />}
                          {cook && (
                            <NoteBox
                              line
                              label={meal === "lunch" ? t(`Notes for lunch on ${fmtDate(m.date)} (optional)`, `Notas para la comida del ${capDate(fmtDate(m.date, true))} (opcional)`) : t(`Notes for dinner on ${fmtDate(m.date)} (optional)`, `Notas para la cena del ${capDate(fmtDate(m.date, true))} (opcional)`)}
                              value={m[meal].note}
                              placeholder={t("e.g. kids eat earlier, birthday dinner, not spicy…", "ej. los niños comen antes, cena de cumpleaños, sin picante…")}
                              onChange={(v) => setMeal(i, (x) => ({ ...x, [meal]: { ...x[meal], note: v } }))}
                            />
                          )}
                        </div>
                      )}
                      </>)}
                    </div>
                  ))}
                  {chef && (m.lunch.on || m.dinner.on) && (
                    <DayNote
                      label={t("Note for the chef (optional)", "Nota para el chef (opcional)")}
                      value={dayNote(m.date, "ld")}
                      placeholder={t("e.g. birthday dinner, seafood night, something simple for the kids…", "ej. cena de cumpleaños, noche de mariscos, algo sencillo para los niños…")}
                      onChange={(v) => setDayNote(m.date, "ld", v)}
                    />
                  )}
                  <div className="arr-day-nav">
                    {prev ? (
                      <button type="button" className="arr-day-nav-btn" onClick={() => goDay(setLDay, pos - 1, "arr-extra")}>← {fmtDate(prev.date, es)}</button>
                    ) : <span />}
                    {next && (
                      <button type="button" className="arr-day-nav-btn is-next" onClick={() => goDay(setLDay, pos + 1, "arr-extra")}>{t("Next day", "Siguiente día")}: {fmtDate(next.date, es)} →</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

        </section>
      )}

      {/* 4 · Golf carts */}
      {step === 4 && (
        <section>
          <h1 className="arr-h1">{t("Golf carts", "Carritos de golf")}</h1>
          {policy}
          {!pm ? (
            <p className="arr-p">
              {t(
                "Golf carts aren't needed at this villa. If you'd like help with transportation during your stay, tell your concierge in the notes at the end.",
                "En esta villa no se necesitan carritos de golf. Si quieres ayuda con transporte durante tu estancia, cuéntale a tu concierge en las notas al final."
              )}
            </p>
          ) : (<>
          <p className="arr-p">
            {t(
              `The easiest way to get around Punta Mita and the town of Punta de Mita. Per day: 4-passenger ${mxn(GOLF_CARTS[season]["4"])} · 6-passenger ${mxn(GOLF_CARTS[season]["6"])}. Driving is at your own risk; damage is charged by the rental company.`,
              `La forma más fácil de moverse en Punta Mita y el pueblo de Punta de Mita. Por día: 4 pasajeros ${mxn(GOLF_CARTS[season]["4"])} · 6 pasajeros ${mxn(GOLF_CARTS[season]["6"])}. Se maneja bajo tu propio riesgo; los daños los cobra la arrendadora.`
            )}
          </p>
          <div className="arr-note">
            {includedSeats
              ? t(
                  `Your rental already includes ${includedCartsText(setup)}. Add carts here only if you'd like extra ones.`,
                  `Tu renta ya incluye ${includedCartsText(setup, true)}. Agrega carritos aquí solo si quieres adicionales.`
                )
              : t(
                  "Your rental doesn't include a golf cart. You can rent them here for your stay.",
                  "Tu renta no incluye carrito de golf. Puedes rentarlos aquí para tu estancia."
                )}
          </div>
          {(() => {
            const sug = cartSuggestion(counts.total, includedSeats);
            if (!sug) return null;
            const seats = a.carts.reduce((n, g) => n + Number(g.size) * g.qty, 0);
            const enough = includedSeats + seats >= counts.total;
            if (enough && a.carts.length) return null;
            const label = es
              ? `${sug.qty} carrito${sug.qty > 1 ? "s" : ""} de ${sug.size} pasajeros`
              : `${sug.qty} ${sug.size}-passenger cart${sug.qty > 1 ? "s" : ""}`;
            return (
              <div className="arr-card mb-4">
                <p className="arr-p mb-3">
                  {t(
                    includedSeats
                      ? `You're a group of ${counts.total}, so the included ${setup.carts4 + setup.carts6 > 1 ? "carts won't" : "cart won't"} fit everyone. We suggest adding ${label} so you can all get around together.`
                      : `You're a group of ${counts.total}. We suggest ${label} so you can all get around together.`,
                    includedSeats
                      ? `Son ${counts.total} personas, así que ${setup.carts4 + setup.carts6 > 1 ? "los carritos incluidos no alcanzan" : "el carrito incluido no alcanza"} para todos. Te sugerimos agregar ${label} para que puedan moverse todos juntos.`
                      : `Son ${counts.total} personas. Te sugerimos ${label} para que puedan moverse todos juntos.`
                  )}
                </p>
                <button
                  type="button"
                  className="arr-add mt-0"
                  onClick={() => up((x) => ({ ...x, carts: [...x.carts, { id: rid(), size: sug.size, qty: sug.qty, from: r.checkIn, to: r.checkOut }] }))}
                >
                  + {t(`Add ${label}`, `Agregar ${label}`)}
                </button>
              </div>
            );
          })()}
          <div className="space-y-4">
            {a.carts.map((g) => lockOf(`cart-${g.id}`) ? (
              <div key={g.id} className="arr-card">
                <p className="arr-card-title">{includedSeats ? t("Extra golf cart", "Carrito adicional") : t("Golf cart", "Carrito de golf")}</p>
                <p className="arr-p" style={{ margin: 0 }}>{g.qty} × {g.size} {t("passengers", "pasajeros")} · {capDate(fmtDate(g.from, es))} → {capDate(fmtDate(g.to, es))}</p>
                <Locked k={`cart-${g.id}`} />
              </div>
            ) : (
              <div key={g.id} className="arr-card">
                <div className="flex items-center justify-between">
                  <p className="arr-card-title">{includedSeats ? t("Extra golf cart", "Carrito adicional") : t("Golf cart", "Carrito de golf")}</p>
                  <button type="button" className="arr-link" onClick={() => up((x) => ({ ...x, carts: x.carts.filter((y) => y.id !== g.id) }))}>{t("Remove", "Quitar")}</button>
                </div>
                <div className="arr-yesno">
                  {(["4", "6"] as const).map((sz) => (
                    <button key={sz} type="button" className={`arr-choice${g.size === sz ? " is-on" : ""}`} onClick={() => up((x) => ({ ...x, carts: x.carts.map((y) => (y.id === g.id ? { ...y, size: sz } : y)) }))}>
                      {sz} {t("passengers", "pasajeros")}
                    </button>
                  ))}
                </div>
                <div className="arr-box mt-3"><Counter label={t("How many", "Cuántos")} value={g.qty} min={1} onChange={(n) => up((x) => ({ ...x, carts: x.carts.map((y) => (y.id === g.id ? { ...y, qty: n } : y)) }))} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <Picker label={t("From", "Desde")} value={g.from} options={dateOpts(stayDates)} placeholder={t("Select", "Elige")} onChange={(v) => up((x) => ({ ...x, carts: x.carts.map((y) => (y.id === g.id ? { ...y, from: v } : y)) }))} />
                  <Picker label={t("To", "Hasta")} value={g.to} options={dateOpts(stayDates)} placeholder={t("Select", "Elige")} onChange={(v) => up((x) => ({ ...x, carts: x.carts.map((y) => (y.id === g.id ? { ...y, to: v } : y)) }))} />
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="arr-add" onClick={() => up((x) => ({ ...x, carts: [...x.carts, { id: rid(), size: "6", qty: 1, from: r.checkIn, to: r.checkOut }] }))}>+ {t("Add a golf cart", "Agregar carrito de golf")}</button>
          {a.carts.length === 0 && <p className="arr-hint">{t("Skip this step if you don't need extra golf carts.", "Salta este paso si no necesitas carritos adicionales.")}</p>}
          </>)}
        </section>
      )}

      {/* 5 · Celebrations & activities */}
      {step === 5 && (
        <section>
          <h1 className="arr-h1">{t("Celebrations & activities", "Celebraciones y actividades")}</h1>

          <div className="arr-card arr-later">
            <p className="arr-card-title">{t("Still talking it over with your group?", "¿Todavía lo están platicando con tu grupo?")}</p>
            <p className="arr-p">
              {t(
                `You can send your guide now and add celebrations and activities later, ${laterBy}, from this same link. We'll send you a reminder.`,
                `Puedes enviar tu guía ahora y agregar celebraciones y actividades después, ${laterBy}, desde este mismo enlace. Te enviaremos un recordatorio.`
              )}
            </p>
            <label className="arr-toggle">
              <input type="checkbox" checked={!!a.activitiesLater} onChange={(e) => up((x) => ({ ...x, activitiesLater: e.target.checked }))} />
              <span>{t("We'll choose them later", "Las elegiremos después")}</span>
            </label>
            <div className="arr-later-actions">
              <button
                type="button"
                className="arr-choice"
                onClick={() =>
                  shareWithGroup(
                    `${siteBase}/discover-punta-mita`,
                    t(`Ideas for our stay at ${r.villa}. Tell me what you'd like to do:`, `Ideas para nuestra estancia en ${r.villa}. Dime qué te gustaría hacer:`)
                  )
                }
              >
                {t("Share ideas with my group", "Compartir ideas con mi grupo")}
              </button>
              <a className="arr-link" href={`${es ? "/es" : ""}/discover-punta-mita`} target="_blank" rel="noopener">{t("See all experiences ↗", "Ver todas las experiencias ↗")}</a>
            </div>
          </div>

          <h2 className="arr-h2">{t("Celebrating something?", "¿Celebran algo?")}</h2>
          <p className="arr-p">{t("Birthday, anniversary, honeymoon… tell us and we'll help make it special.", "Cumpleaños, aniversario, luna de miel… cuéntanos y te ayudamos a hacerlo especial.")}</p>
          {a.celebrations.length > 0 && (
            <div className="arr-reqs">
              {a.celebrations.map((c) => (
                <div key={c.id} className="arr-req">
                  <div className="min-w-0">
                    <p className="arr-req-title">{celebrationTitle(c, es) || t("Celebration", "Celebración")}</p>
                    <p className="arr-req-sub">
                      {[c.date ? fmtDate(c.date, es) : t("Date to confirm", "Fecha por confirmar"), c.prepare.map((p) => { const k = CELEBRATION_EXTRAS.find((e) => e.key === p); return k ? (es ? k.es : k.en) : p; }).join(", ")].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {lockOf(`cel-${c.id}`) ? (
                    <Locked k={`cel-${c.id}`} />
                  ) : (
                  <div className="arr-req-actions">
                    <button type="button" className="arr-link" onClick={() => setCelDraft({ c: { ...c, prepare: [...c.prepare] }, isNew: false })}>{t("Edit", "Editar")}</button>
                    <button type="button" className="arr-link" onClick={() => up((x) => ({ ...x, celebrations: x.celebrations.filter((y) => y.id !== c.id) }))}>{t("Remove", "Quitar")}</button>
                  </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <button type="button" className="arr-choice arr-add-btn" onClick={() => setCelDraft({ c: { id: rid(), date: "", kind: "", occasion: "", prepare: [], notes: "" }, isNew: true })}>
            + {a.celebrations.length ? t("Add another celebration", "Agregar otra celebración") : t("Add a celebration", "Agregar una celebración")}
          </button>

          <h2 className="arr-h2">{t("Activities & reservations", "Actividades y reservaciones")}</h2>
          {policy}
          <p className="arr-p">{t("Tap anything you'd like to do, choose your preferred days, and your concierge will confirm availability, times and prices. You can ask for the same activity more than once.", "Toca lo que te gustaría hacer, elige tus días preferidos y tu concierge confirmará disponibilidad, horarios y precios. Puedes pedir la misma actividad más de una vez.")}</p>

          {a.activities.length > 0 && (
            <div className="arr-reqs">
              <p className="arr-reqs-head">{t(`Your requests (${a.activities.length})`, `Tus solicitudes (${a.activities.length})`)}</p>
              {a.activities.map((x0) => (
                <div key={x0.id} className="arr-req">
                  <div className="min-w-0">
                    <p className="arr-req-title">{actTitle(x0)}</p>
                    <p className="arr-req-sub">{actSummary(x0)}</p>
                  </div>
                  {lockOf(`act-${x0.id}`) ? (
                    <Locked k={`act-${x0.id}`} />
                  ) : (
                  <div className="arr-req-actions">
                    <button type="button" className="arr-link" onClick={() => openAct(x0)}>{t("Edit", "Editar")}</button>
                    <button type="button" className="arr-link" onClick={() => up((x) => ({ ...x, activities: x.activities.filter((y) => y.id !== x0.id) }))}>{t("Remove", "Quitar")}</button>
                  </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Categories: wrap, never scroll sideways */}
          <div className="arr-cats" role="tablist">
            {menus.discover.map((c) => {
              const n = a.activities.filter((x) => x.category === c.title.en).length;
              const short = CAT_SHORT[c.slug] || c.title;
              return (
                <button key={c.slug} type="button" role="tab" aria-selected={discoverCat === c.slug} className={`arr-cat${discoverCat === c.slug ? " is-on" : ""}`} onClick={() => setDiscoverCat(c.slug)}>
                  {es ? short.es : short.en}
                  {n > 0 && <span className="arr-cat-n">{n}</span>}
                </button>
              );
            })}
            <button type="button" role="tab" aria-selected={discoverCat === "_res"} className={`arr-cat${discoverCat === "_res" ? " is-on" : ""}`} onClick={() => setDiscoverCat("_res")}>
              {t("Reservations", "Reservaciones")}
              {a.activities.some((x) => x.category === "Reservations") && <span className="arr-cat-n">{a.activities.filter((x) => x.category === "Reservations").length}</span>}
            </button>
          </div>

          <div className="arr-acts">
            {(discoverCat === "_res"
              ? RESERVATIONS.map((res) => ({ key: res.key, category: "Reservations", name: es ? res.es : res.en, img: RES_IMG[res.key] || "", desc: RES_DESC[res.key] ? (es ? RES_DESC[res.key].es : RES_DESC[res.key].en) : "" }))
              : (() => {
                  const cat = menus.discover.find((c) => c.slug === discoverCat);
                  // Only real per-activity photos; the category collage isn't shown on each card
                  return (cat?.activities || []).map((act) => ({ key: act.title.en, category: cat!.title.en, name: es ? act.title.es : act.title.en, img: act.image !== cat!.image ? act.image : "", desc: act.desc ? (es ? act.desc.es : act.desc.en) : "" }));
                })()
            ).map((it) => {
              const mine = a.activities.filter((x) => x.activity === it.key);
              // Always a new request: the same activity can be booked several times (two boat trips, three dinners)
              const addNew = () =>
                setActDraft({
                  req: { id: rid(), category: it.category, activity: it.key, option: "", flexible: false, slots: [], people: String(groupSize), notes: "" },
                  time: "",
                  isNew: true,
                });
              return (
                <div key={it.key} className={`arr-act${mine.length ? " is-on" : ""}`}>
                  <button type="button" className="arr-act-main" onClick={addNew} aria-label={mine.length ? t(`Add another: ${it.name}`, `Agregar otra: ${it.name}`) : undefined}>
                    {it.img && (
                      <span className="arr-act-img">
                        <Image src={it.img} alt="" fill sizes="(min-width: 640px) 290px, 90vw" className="object-cover" />
                        {mine.length > 0 && <span className="arr-dish-check" aria-hidden="true">{mine.length > 1 ? mine.length : "✓"}</span>}
                      </span>
                    )}
                    <span className="arr-act-body">
                      <span className="arr-act-name">{it.name}</span>
                      {it.desc && <span className="arr-act-desc">{it.desc}</span>}
                      {!mine.length && <span className="arr-act-add">{t("+ Add", "+ Agregar")}</span>}
                    </span>
                  </button>
                  {mine.length > 0 && (
                    <div className="arr-act-mine">
                      {mine.map((x) => {
                        const text = [x.option && actTitle(x).split(" · ")[0], actSummary(x)].filter(Boolean).join(" · ");
                        return (
                          <p key={x.id} className="arr-act-row">
                            <span>✓ {text}</span>
                            {!lockOf(`act-${x.id}`) && <button type="button" className="arr-link" aria-label={`${t("Edit", "Editar")}: ${text}`} onClick={() => openAct(x)}>{t("Edit", "Editar")}</button>}
                          </p>
                        );
                      })}
                      <button type="button" className="arr-act-more" onClick={addNew}>{t("+ Add another", "+ Agregar otra")}</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="arr-hint">{t("All activities are subject to availability. Your concierge will confirm dates, times and prices.", "Todas las actividades están sujetas a disponibilidad. Tu concierge confirmará fechas, horarios y precios.")}</p>

          {menus.onYourOwn.length > 0 && (
            <div className="arr-note mt-6">
              <p className="arr-p" style={{ margin: 0 }}>
                <b>{t("Good to know, no booking needed:", "Bueno saber, sin reservar:")}</b>{" "}
                {menus.onYourOwn.map((o, i) => (
                  <React.Fragment key={o.href}>
                    {i > 0 && " · "}
                    <a className="underline underline-offset-2" href={`${es ? "/es" : ""}${o.href}`} target="_blank" rel="noopener">{es ? o.title.es : o.title.en}</a>
                  </React.Fragment>
                ))}
                . {t("You can simply go whenever you like; ask your concierge if you need directions or transportation.", "Puedes ir cuando quieras; pregunta a tu concierge si necesitas indicaciones o transporte.")}
              </p>
            </div>
          )}

          {/* Plan one activity */}
          {actDraft && (() => {
            const d = actDraft.req;
            const setD = (patch: Partial<ActivityRequest>, time?: string) =>
              setActDraft((s) => (s ? { ...s, time: time ?? s.time, req: { ...s.req, ...patch } } : s));
            const act = menus.discover.flatMap((c) => c.activities).find((v) => v.title.en === d.activity);
            const isRes = d.category === "Reservations";
            const days = d.slots.map((sl) => sl.date).filter(Boolean);
            const restMeal = RESTAURANT_MEAL[d.activity];
            const needsRestaurant = !!restMeal && !d.notes.trim();
            const others = a.activities.filter((x) => x.activity === d.activity && x.id !== d.id);
            const canSave = (d.flexible || days.length > 0) && !needsRestaurant;
            const save = () => {
              if (!canSave) return;
              up((x) => ({
                ...x,
                activities: actDraft.isNew ? [...x.activities, d] : x.activities.map((y) => (y.id === d.id ? d : y)),
              }));
              setActDraft(null);
            };
            const desc = act?.desc ? (es ? act.desc.es : act.desc.en) : RES_DESC[d.activity] ? (es ? RES_DESC[d.activity].es : RES_DESC[d.activity].en) : "";
            return (
              <Sheet
                title={actName(d)}
                onClose={() => setActDraft(null)}
                footer={
                  <>
                    {!actDraft.isNew && (
                      <button type="button" className="arr-link mr-auto" onClick={() => { up((x) => ({ ...x, activities: x.activities.filter((y) => y.id !== d.id) })); setActDraft(null); }}>
                        {t("Remove", "Quitar")}
                      </button>
                    )}
                    <button type="button" className="arr-choice" onClick={() => setActDraft(null)}>{t("Cancel", "Cancelar")}</button>
                    <button type="button" className="arr-choice is-on" disabled={!canSave} onClick={save}>
                      {actDraft.isNew ? t("Add to my requests", "Agregar a mis solicitudes") : t("Save changes", "Guardar cambios")}
                    </button>
                  </>
                }
              >
                {(act?.image && act.image !== menus.discover.find((c) => c.title.en === d.category)?.image ? act.image : RES_IMG[d.activity]) && (
                  <span className="arr-sheet-img">
                    <Image src={(act?.image && act.image !== menus.discover.find((c) => c.title.en === d.category)?.image ? act.image : RES_IMG[d.activity])!} alt="" fill sizes="560px" className="object-cover" />
                  </span>
                )}
                {desc && <p className="arr-modal-desc" style={{ marginTop: 0 }}>{desc}</p>}
                {actDraft.isNew && others.length > 0 && (
                  <div className="arr-who mt-3" style={{ paddingBottom: 10, marginBottom: 0 }}>
                    <p className="arr-who-sub" style={{ margin: 0 }}><b>{t("This is an additional request. You already have:", "Esta es una solicitud adicional. Ya tienes:")}</b></p>
                    {others.map((x) => <p key={x.id} className="arr-who-sub" style={{ margin: "2px 0 0" }}>{[x.option && actTitle(x).split(" · ")[0], actSummary(x)].filter(Boolean).join(" · ")}</p>)}
                  </div>
                )}
                {act && act.options.length > 0 && (
                  <>
                    <span className="iq-label mt-4 block">{t("Which experience? (optional)", "¿Qué experiencia? (opcional)")}</span>
                    <div className="arr-chips">
                      {act.options.map((o) => {
                        const on = d.option === o.en;
                        return (
                          <button key={o.en} type="button" aria-pressed={on} className={`arr-chip${on ? " is-on" : ""}`} onClick={() => setD({ option: on ? "" : o.en })}>
                            {es ? o.es : o.en}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                <div className="arr-kind-head mt-5">
                  <span className="iq-label">{t("Preferred days", "Días preferidos")}</span>
                  <span className="arr-kind-count">{t("Up to 3 options", "Hasta 3 opciones")}</span>
                </div>
                <p className="arr-hint" style={{ margin: "0 0 8px" }}>{t("We'll book one of these days. To do it more than once, add another request afterwards.", "Reservaremos uno de estos días. Si quieres hacerlo más de una vez, agrega otra solicitud después.")}</p>
                {!d.flexible && (
                  <DayPick
                    days={stayDates}
                    selected={days}
                    es={es}
                    onToggle={(day) => {
                      if (days.includes(day)) setD({ slots: d.slots.filter((sl) => sl.date !== day) });
                      else if (days.length < 3) setD({ slots: [...d.slots, { date: day, time: actDraft.time }].sort((p, q) => p.date.localeCompare(q.date)) });
                    }}
                  />
                )}
                <label className="arr-toggle mt-3">
                  <input type="checkbox" checked={d.flexible} onChange={(e) => setD({ flexible: e.target.checked, slots: e.target.checked ? [] : d.slots })} />
                  <span>{t("I'm flexible: any day works", "Soy flexible: cualquier día me funciona")}</span>
                </label>
                {/* Going to a restaurant on a day the villa's cook also prepares that meal */}
                {restMeal && mealIncluded(setup, restMeal) && days.map((day) => {
                  const k = a.meals.findIndex((m) => m.date === day);
                  if (k < 0 || !a.meals[k][restMeal].on || day === r.checkOut || lockOf(`${restMeal}-${day}`)) return null;
                  return (
                    <div key={day} className="arr-who mt-3" style={{ paddingBottom: 12, marginBottom: 0 }}>
                      <p className="arr-who-sub" style={{ marginTop: 0 }}>{restMeal === "dinner" ? t(`Dinner at the villa is also planned for ${fmtDate(day)}.`, `También hay cena en la villa el ${capDate(fmtDate(day, true))}.`) : t(`Lunch at the villa is also planned for ${fmtDate(day)}.`, `También hay comida en la villa el ${capDate(fmtDate(day, true))}.`)}</p>
                      {opened && !mealsOpened ? (
                        <p className="arr-who-sub" style={{ margin: 0 }}>
                          {t("If you're eating out, please ", "Si van a comer fuera, ")}
                          <a className="underline underline-offset-2" href={waLink} target="_blank" rel="noopener">{t("tell your concierge", "avísale a tu concierge")}</a>
                          {t(" so the cook doesn't prepare it.", " para que no se prepare.")}
                        </p>
                      ) : (
                      <button type="button" className="arr-chip" style={{ minHeight: 44 }} onClick={() => setMeal(k, (x) => ({ ...x, [restMeal]: { ...x[restMeal], on: false, out: true } }))}>
                        {restMeal === "dinner" ? t("We're eating out: skip dinner at the villa", "Cenamos fuera: quitar la cena en la villa") : t("We're eating out: skip lunch at the villa", "Comemos fuera: quitar la comida en la villa")}
                      </button>
                      )}
                    </div>
                  );
                })}

                <span className="iq-label mt-5 block">{isRes ? t("Preferred time", "Hora preferida") : t("Time of day", "Momento del día")}</span>
                {isRes ? (
                  <Picker
                    label=""
                    value={actDraft.time}
                    options={[{ value: "", label: t("Any time", "Cualquier hora") }, ...timesFor(d.activity, actDraft.time)]}
                    placeholder={t("Any time", "Cualquier hora")}
                    onChange={(v) => setD({ slots: d.slots.map((sl) => ({ ...sl, time: v })) }, v)}
                  />
                ) : (
                  <div className="arr-chips">
                    {[...TIMES_OF_DAY, { key: "", en: "Any time", es: "Cualquier hora" }].map((tm) => {
                      const on = actDraft.time === tm.key;
                      return (
                        <button key={tm.key || "any"} type="button" aria-pressed={on} className={`arr-chip${on ? " is-on" : ""}`} onClick={() => setD({ slots: d.slots.map((sl) => ({ ...sl, time: tm.key })) }, tm.key)}>
                          {es ? tm.es : tm.en}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-4">
                  <Counter
                    label={t("People", "Personas")}
                    sub={t(`Your group: ${groupSize}`, `Tu grupo: ${groupSize}`)}
                    value={Math.min(Number(d.people) || 1, groupSize)}
                    min={1}
                    max={groupSize}
                    onChange={(n) => setD({ people: String(n) })}
                  />
                </div>

                <div className="iq-field mt-2">
                  <span className="iq-label">{restMeal ? t("Preferred restaurant *", "Restaurante de tu preferencia *") : t("Notes (optional)", "Notas (opcional)")}</span>
                  <input className="iq-input" value={d.notes} placeholder={restMeal ? t("e.g. Café des Artistes", "ej. Café des Artistes") : t("Anything we should know", "Algo que debamos saber")} onChange={(e) => setD({ notes: e.target.value })} />
                </div>
                {!canSave && (
                  <p className="arr-hint" style={{ margin: "4px 0 0" }}>
                    {needsRestaurant
                      ? t("Tell us which restaurant you'd like.", "Dinos qué restaurante prefieres.")
                      : t("Choose at least one day, or tick “any day works”.", "Elige al menos un día, o marca “cualquier día”.")}
                  </p>
                )}
              </Sheet>
            );
          })()}

          {/* Plan a celebration */}
          {celDraft && (() => {
            const c = celDraft.c;
            const setC = (patch: Partial<typeof c>) => setCelDraft((s) => (s ? { ...s, c: { ...s.c, ...patch } } : s));
            const canSave = !!c.date && (!!c.kind || !!c.occasion.trim());
            const save = () => {
              if (!canSave) return;
              up((x) => ({ ...x, celebrations: celDraft.isNew ? [...x.celebrations, c] : x.celebrations.map((y) => (y.id === c.id ? c : y)) }));
              setCelDraft(null);
            };
            return (
              <Sheet
                title={celDraft.isNew ? t("Add a celebration", "Agregar una celebración") : celebrationTitle(c, es) || t("Celebration", "Celebración")}
                onClose={() => setCelDraft(null)}
                footer={
                  <>
                    {!celDraft.isNew && (
                      <button type="button" className="arr-link mr-auto" onClick={() => { up((x) => ({ ...x, celebrations: x.celebrations.filter((y) => y.id !== c.id) })); setCelDraft(null); }}>
                        {t("Remove", "Quitar")}
                      </button>
                    )}
                    <button type="button" className="arr-choice" onClick={() => setCelDraft(null)}>{t("Cancel", "Cancelar")}</button>
                    <button type="button" className="arr-choice is-on" disabled={!canSave} onClick={save}>
                      {celDraft.isNew ? t("Add celebration", "Agregar celebración") : t("Save changes", "Guardar cambios")}
                    </button>
                  </>
                }
              >
                <span className="iq-label block">{t("What are you celebrating?", "¿Qué celebran?")}</span>
                <div className="arr-chips">
                  {CELEBRATION_KINDS.map((k) => (
                    <button key={k.key} type="button" aria-pressed={c.kind === k.key} className={`arr-chip${c.kind === k.key ? " is-on" : ""}`} onClick={() => setC({ kind: c.kind === k.key ? "" : k.key })}>
                      {es ? k.es : k.en}
                    </button>
                  ))}
                </div>
                <div className="iq-field mt-3">
                  <span className="iq-label">{t("Who or what? (optional)", "¿De quién o qué? (opcional)")}</span>
                  <input className="iq-input" value={c.occasion} placeholder={t("e.g. Kristen's 50th", "ej. Los 50 de Kristen")} onChange={(e) => setC({ occasion: e.target.value })} />
                </div>
                <span className="iq-label mt-2 block">{t("Date", "Fecha")}</span>
                <DayPick days={stayDates} selected={c.date ? [c.date] : []} es={es} onToggle={(day) => setC({ date: c.date === day ? "" : day })} />
                <span className="iq-label mt-5 block">{t("Should we prepare something?", "¿Preparamos algo?")}</span>
                <div className="arr-chips">
                  {CELEBRATION_EXTRAS.map((ex) => {
                    const on = c.prepare.includes(ex.key);
                    return (
                      <button key={ex.key} type="button" aria-pressed={on} className={`arr-chip${on ? " is-on" : ""}`} onClick={() => setC({ prepare: on ? c.prepare.filter((k) => k !== ex.key) : [...c.prepare, ex.key] })}>
                        {es ? ex.es : ex.en}
                      </button>
                    );
                  })}
                </div>
                <div className="iq-field mt-3">
                  <span className="iq-label">{t("Details (optional)", "Detalles (opcional)")}</span>
                  <input className="iq-input" value={c.notes} placeholder={t("Cake flavor, colors, surprise…", "Sabor del pastel, colores, sorpresa…")} onChange={(e) => setC({ notes: e.target.value })} />
                </div>
                {!canSave && <p className="arr-hint" style={{ margin: "4px 0 0" }}>{t("Choose what you're celebrating and the date.", "Elige qué celebran y la fecha.")}</p>}
              </Sheet>
            );
          })()}

          <h2 className="arr-h2">{t("Anything else?", "¿Algo más?")}</h2>
          <textarea className="iq-input" rows={3} value={a.notes} placeholder={t("Anything we should know or prepare", "Cualquier cosa que debamos saber o preparar")} onChange={(e) => up((x) => ({ ...x, notes: e.target.value }))} />
        </section>
      )}

      {/* 6 · Review */}
      {last && (
        <section>
          <h1 className="arr-h1">{t("Review & confirm", "Revisar y confirmar")}</h1>
          <p className="arr-p">{opened ? t(`Please check everything. You can change: ${openedNames}.`, `Revisa todo. Puedes cambiar: ${openedNames}.`) : t("Please check everything. Tap “Edit” on any section to change it.", "Revisa todo. Toca “Editar” en cualquier sección para cambiarla.")}</p>
          {reviewView(
            <>
          {staff ? (
            <>
              <label className="arr-toggle mt-5">
                <input type="checkbox" checked={notifyGuest} onChange={(e) => setNotifyGuest(e.target.checked)} />
                <span>Enviarle al huésped una copia de su guía actualizada (en su conversación de correo)</span>
              </label>
              {error && <p className="arr-warn mt-3" role="alert">{error}</p>}
              {applied && <p className="arr-staff-ok mt-3">Cambios aplicados ✓ Ya están en el panel.</p>}
              <button type="button" className="arr-primary arr-staff-btn" disabled={sending} onClick={applyAsConcierge}>
                {sending ? "Aplicando…" : "Aplicar cambios del concierge"}
              </button>
            </>
          ) : (
            <>
          <div className="iq-field mt-5"><span className="iq-label">{t("Type your full name to confirm", "Escribe tu nombre completo para confirmar")}</span>
            <input className="iq-input" value={a.confirmName} onChange={(e) => up((x) => ({ ...x, confirmName: e.target.value }))} autoComplete="name" /></div>
          <label className="arr-toggle mt-2">
            <input type="checkbox" checked={a.confirmed} onChange={(e) => up((x) => ({ ...x, confirmed: e.target.checked }))} />
            <span>{t("I confirm this information is correct and agree to the prices shown.", "Confirmo que esta información es correcta y acepto los precios indicados.")}</span>
          </label>
          {error && <p className="arr-warn mt-3" role="alert">{error}</p>}
          {fewBox}
          <button type="button" className="arr-primary" disabled={sending} onClick={submit}>
            {sending ? t("Sending…", "Enviando…") : r.submittedAt && (r.id !== "demo" || opened) ? t("Send my changes to my concierge", "Enviar mis cambios a mi concierge") : t("Confirm & send to my concierge", "Confirmar y enviar a mi concierge")}
          </button>
            </>
          )}
            </>
          )}
        </section>
      )}

      {/* Navigation */}
      {!last && stepError && <p id="arr-step-error" className="arr-warn mt-6" role="alert">{stepError}</p>}
      {!last && fewBox}
      {!last && (
        <div className="arr-nav">
          {flow.indexOf(step) > 0 && <button type="button" className="arr-back" onClick={() => go(flow[flow.indexOf(step) - 1])}>←</button>}
          <button type="button" className="arr-next" onClick={next}>
            {step === 0 ? t("Start", "Empezar") : t("Continue", "Continuar")}
          </button>
        </div>
      )}
      {last && (
        <button type="button" className="arr-link mt-6" onClick={() => go(flow[flow.indexOf(step) - 1] ?? 5)}>← {t("Back", "Atrás")}</button>
      )}
    </div>
  );
}
