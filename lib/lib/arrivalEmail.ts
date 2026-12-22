// ─────────────────────────────────────────────────────────────
// Designed HTML emails for the arrival guide (concierge + guest copy).
// Email-safe: tables and inline styles only, Beyond Traveling colors.
// Sent by the Concierge Master Sheet's Apps Script (see lib/concierge.ts).
// ─────────────────────────────────────────────────────────────

import type { Itinerary } from "@/lib/arrival";

const NAVY = "#1E3A5F";
const GOLD = "#B8863E";
const GOLD_TEXT = "#8F6A2E";
const CREAM = "#F8F4EC";
const SAND = "#ECE3D2";
const TEXT = "#33363B";
const MUTED = "#5A5E65";
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "Helvetica,Arial,sans-serif";

const esc = (s: string) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Audience = "concierge" | "guest";

// ─── Guest emails: "concierge letter" layout ────────────────────────────────
// Gmail sends emails built from big images, photo banners and image buttons to Promotions, where
// guests miss them. Emails the guest NEEDS use this layout instead: NO images at all; the brand comes
// from typography and colors (text letterhead, serif headings, a cream "your stay" card, one HTML
// button), like a hotel confirmation. Same design as the pre-arrival and arrival emails
// (Payment Reminders library). Keep it image-free.

/** Who signs the concierge emails, e.g. "Paloma Mejía". Empty = "Beyond Traveling Concierge". */
export const CONCIERGE_SIGNER = "";
const GOLD_LINE = "#B8863E";
const RULE = "#E7DCC7";
const INK = "#2E3238";
const GREY = "#6B6F76";

/** A plain text link. */
const a = (href: string, text: string) => `<a href="${esc(href)}" style="color:${NAVY};text-decoration:underline">${esc(text)}</a>`;
const para = (html: string) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.65;color:${INK}">${html}</p>`;
const head = (text: string) => `<p style="margin:0 0 14px;font-family:${SERIF};font-size:22px;line-height:1.3;color:${NAVY}">${esc(text)}</p>`;
/** The cream "your stay" card: title, subtitle and optional rows [label, valueHtml]. */
const card = (title: string, sub: string, rows: [string, string][] = []) => {
  const r = rows
    .map(
      ([k, v]) => `<tr><td style="padding:7px 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:12px;letter-spacing:.5px;text-transform:uppercase;color:${GREY};width:38%;vertical-align:top">${esc(k)}</td>
      <td style="padding:7px 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:14px;line-height:1.5;color:${INK}">${v}</td></tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 22px;background:${CREAM};border-left:3px solid ${GOLD_LINE}"><tr><td style="padding:16px 20px 12px">
    <p style="margin:0;font-family:${SERIF};font-size:19px;color:${NAVY}">${esc(title)}</p>
    ${sub ? `<p style="margin:3px 0 ${r ? 10 : 2}px;font-family:${SANS};font-size:14px;color:${INK}">${sub}</p>` : ""}
    ${r ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r}</table>` : ""}
  </td></tr></table>`;
};
/** One button, built in HTML (not an image). */
const htmlButton = (href: string, text: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 22px"><tr><td bgcolor="${NAVY}" style="background:${NAVY};border-radius:2px">
    <a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font-family:${SANS};font-size:14px;font-weight:bold;letter-spacing:.5px;color:#ffffff;text-decoration:none">${esc(text)}</a>
  </td></tr></table>`;

/** The message without its "Hi Name, " opening (the greeting is shown as a heading), first letter capitalized. */
const noGreeting = (text: string) => {
  const rest = text.replace(/^(Hi|Hola) [^,]*, /, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};

function letter(o: { lang: "en" | "es"; preheader: string; body: string }): string {
  const sign = CONCIERGE_SIGNER
    ? `<span style="font-family:${SERIF};font-size:16px;color:${NAVY}">${esc(CONCIERGE_SIGNER)}</span><br>Concierge · Beyond Traveling`
    : `<span style="font-family:${SERIF};font-size:16px;color:${NAVY}">Beyond Traveling Concierge</span>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:24px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px"><tr><td style="text-align:left">
  <p style="margin:0;font-family:${SERIF};font-size:15px;letter-spacing:4px;color:${NAVY}">BEYOND TRAVELING</p>
  <p style="margin:3px 0 0;font-family:${SANS};font-size:10px;letter-spacing:3px;color:${GOLD_TEXT}">CONCIERGE · PUNTA MITA</p>
  <div style="width:44px;height:2px;background:${GOLD_LINE};margin:14px 0 26px;line-height:2px;font-size:0">&nbsp;</div>
  ${o.body}
  <p style="margin:26px 0 0;font-family:${SANS};font-size:13px;line-height:1.7;color:${GREY}">${sign}</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

/** What the guest changed when sending the guide again: per section, lines added and removed. */
export type GuideChange = { section: string; added: string[]; removed: string[] };

export function guideChanges(before: Itinerary, after: Itinerary): GuideChange[] {
  const out: GuideChange[] = [];
  const g = (it: Itinerary) => it.guest.map((x) => `${x.label}: ${x.value}`);
  const diff = (section: string, a: string[], b: string[]) => {
    const added = b.filter((x) => !a.includes(x));
    const removed = a.filter((x) => !b.includes(x));
    if (added.length || removed.length) out.push({ section, added, removed });
  };
  diff(after.lang === "es" ? "Huésped principal" : "Main guest", g(before), g(after));
  const titles = Array.from(new Set([...before.sections.map((s) => s.title), ...after.sections.map((s) => s.title)]));
  for (const title of titles) {
    const a = before.sections.find((s) => s.title === title);
    const b = after.sections.find((s) => s.title === title);
    diff(title, a?.items || [], b?.items || []);
  }
  return out;
}

export function renderArrivalEmail(
  it: Itinerary,
  o: { audience: Audience; link: string; guestName: string; bookingId?: string; changes?: GuideChange[] | null }
): string {
  const es = it.lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const first = (o.guestName || "").trim().split(/\s+/)[0] || "";

  if (o.audience === "guest") {
    const sec = it.sections
      .map(
        (x) =>
          `<p style="margin:18px 0 4px;font-family:${SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${GOLD_TEXT}">${esc(x.title)}${x.note ? ` <span style="text-transform:none;letter-spacing:0;color:${GREY}">· ${esc(x.note)}</span>` : ""}</p>` +
          x.items.map((i) => `<div style="margin:0;padding:6px 0;border-bottom:1px solid ${RULE};font-family:${SANS};font-size:14px;line-height:1.5;color:${INK}">${esc(i)}</div>`).join("")
      )
      .join("");
    return letter({
      lang: it.lang,
      preheader: t("A copy of your arrival guide", "Una copia de tu guía de llegada"),
      body:
        head(t(`Thank you, ${first}`, `¡Gracias, ${first}!`)) +
        para(
          esc(
            t(
              "We received your arrival guide. Below is a copy of everything you sent. Your concierge will check availability and prepare your itinerary.",
              "Recibimos tu guía de llegada. Abajo tienes una copia de todo lo que nos enviaste. Tu concierge revisará la disponibilidad y preparará tu itinerario."
            )
          )
        ) +
        card(it.stay.villa, esc(it.stay.dates), it.guest.map((g) => [g.label, esc(g.value)] as [string, string])) +
        htmlButton(o.link, t("Review or change my answers", "Revisar o cambiar mis respuestas")) +
        sec +
        `<p style="margin:18px 0 0;font-family:${SANS};font-size:13px;color:${GREY}">${esc(it.confirmedBy.label)}: ${esc(it.confirmedBy.value)}</p>`,
    });
  }

  const updated = o.audience === "concierge" && Array.isArray(o.changes);
  const title =
    o.audience === "concierge" ? (updated ? "Arrival guide CHANGED" : "Arrival guide received") : t("Your arrival guide", "Tu guía de llegada");
  const intro =
    o.audience === "concierge"
      ? updated
        ? o.changes!.length
          ? `<b>${esc(o.guestName)}</b> changed their arrival guide${o.bookingId ? ` (${esc(o.bookingId)})` : ""}. What changed is first; the full, updated guide is below. In the panel, the services that changed are marked until you update their status.`
          : `<b>${esc(o.guestName)}</b> sent their arrival guide again${o.bookingId ? ` (${esc(o.bookingId)})` : ""}, with no changes.`
        : `<b>${esc(o.guestName)}</b> sent their arrival guide${o.bookingId ? ` (${esc(o.bookingId)})` : ""}. Reply to this email to write to the guest directly.`
      : t(
          `Hi ${esc(first)}, thank you! We received your arrival guide. Here is a copy of everything you sent. Your concierge will check availability and prepare your itinerary.`,
          `Hola ${esc(first)}, ¡gracias! Recibimos tu guía de llegada. Esta es una copia de todo lo que nos enviaste. Tu concierge revisará la disponibilidad y preparará tu itinerario.`
        );
  const button =
    o.audience === "concierge" ? "Open the guest's form" : t("Review or change my answers", "Revisar o cambiar mis respuestas");

  const guestRows = it.guest
    .map(
      (g) => `<tr>
        <td style="padding:4px 0;font:13px/1.5 ${SANS};color:${MUTED};width:120px;vertical-align:top">${esc(g.label)}</td>
        <td style="padding:4px 0;font:14px/1.5 ${SANS};color:${TEXT}">${esc(g.value)}</td></tr>`
    )
    .join("");

  const changeBlock =
    updated && o.changes!.length
      ? `<tr><td style="padding:22px 32px 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF6E8;border-left:3px solid #C7782A">
          <tr><td style="padding:14px 18px">
            <p style="margin:0 0 6px;font:600 11px/1.4 ${SANS};letter-spacing:2px;text-transform:uppercase;color:#8A4B12">What changed</p>
            ${o.changes!
              .map(
                (c) =>
                  `<p style="margin:10px 0 2px;font:600 13px/1.4 ${SANS};color:${NAVY}">${esc(c.section)}</p>` +
                  c.added.map((x) => `<p style="margin:2px 0;font:14px/1.5 ${SANS};color:#1F6B3A"><b>+ New:</b> ${esc(x)}</p>`).join("") +
                  c.removed.map((x) => `<p style="margin:2px 0;font:14px/1.5 ${SANS};color:#A23B2A"><b>− Before:</b> <span style="text-decoration:line-through">${esc(x)}</span></p>`).join("")
              )
              .join("")}
          </td></tr>
        </table>
      </td></tr>`
      : "";

  const sections = it.sections
    .map((sec) => {
      const items = sec.items
        .map(
          (x) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${SAND};font:14px/1.55 ${SANS};color:${TEXT}">${esc(x)}</td></tr>`
        )
        .join("");
      return `<tr><td style="padding:22px 32px 0">
        <p style="margin:0 0 4px;font:600 11px/1.4 ${SANS};letter-spacing:2px;text-transform:uppercase;color:${GOLD_TEXT}">${esc(sec.title)}</p>
        ${sec.note ? `<p style="margin:0 0 4px;font:13px/1.5 ${SANS};color:${MUTED}">${esc(sec.note)}</p>` : ""}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${items}</table>
      </td></tr>`;
    })
    .join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:${CREAM}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM}">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${SAND}">
    <tr><td style="background:${NAVY};padding:28px 32px">
      <p style="margin:0;font:600 11px/1.4 ${SANS};letter-spacing:3px;color:${GOLD}">BEYOND TRAVELING</p>
      <p style="margin:10px 0 0;font:normal 28px/1.2 ${SERIF};color:#ffffff">${esc(title)}</p>
    </td></tr>
    <tr><td style="padding:24px 32px 0">
      <p style="margin:0;font:15px/1.6 ${SANS};color:${TEXT}">${intro}</p>
    </td></tr>
    <tr><td style="padding:20px 32px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};border-left:3px solid ${GOLD}">
        <tr><td style="padding:16px 18px">
          <p style="margin:0;font:600 11px/1.4 ${SANS};letter-spacing:2px;text-transform:uppercase;color:${GOLD_TEXT}">${esc(t("Your stay", "Tu estancia"))}</p>
          <p style="margin:6px 0 2px;font:normal 22px/1.25 ${SERIF};color:${NAVY}">${esc(it.stay.villa)}</p>
          <p style="margin:0 0 10px;font:14px/1.5 ${SANS};color:${TEXT}">${esc(it.stay.dates)}</p>
          <table role="presentation" cellpadding="0" cellspacing="0">${guestRows}</table>
        </td></tr>
      </table>
    </td></tr>
    ${changeBlock}
    ${sections}
    <tr><td align="center" style="padding:30px 32px 8px">
      <a href="${esc(o.link)}" style="display:inline-block;background:${NAVY};color:#ffffff;text-decoration:none;font:600 13px/1 ${SANS};letter-spacing:2px;text-transform:uppercase;padding:15px 26px">${esc(button)}</a>
    </td></tr>
    <tr><td style="padding:10px 32px 26px">
      <p style="margin:0;font:12px/1.5 ${SANS};color:${MUTED};text-align:center">${esc(it.confirmedBy.label)}: ${esc(it.confirmedBy.value)}</p>
    </td></tr>
    <tr><td style="background:${CREAM};padding:18px 32px;border-top:1px solid ${SAND}">
      <p style="margin:0;font:12px/1.6 ${SANS};color:${MUTED};text-align:center">
        Beyond Traveling Concierge · Punta Mita, Nayarit<br>
        concierge@beyondtravelingmx.com
      </p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

/** "Guía de Llegada - Name - Property - 4 ene – 8 ene 2027" / "Arrival Guide - Name - Property - Jan 4 – Jan 8, 2027" */
export function arrivalSubject(lang: "en" | "es", guestName: string, villa: string, checkIn: string, checkOut: string): string {
  const es = lang === "es";
  const at = (iso: string) => new Date(`${iso}T12:00:00`);
  const sameYear = checkIn.slice(0, 4) === checkOut.slice(0, 4);
  const fmt = (iso: string, year: boolean) =>
    at(iso).toLocaleDateString(es ? "es-MX" : "en-US", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) }).replace(/\./g, "");
  const dates = `${fmt(checkIn, !sameYear)} – ${fmt(checkOut, true)}`;
  return [es ? "Guía de Llegada" : "Arrival Guide", guestName, villa, dates].filter((x) => String(x || "").trim()).join(" - ");
}

/** Reminder for a guest who hasn't sent the arrival guide (not started, or left half done). */
export function renderReminderEmail(o: {
  lang: "en" | "es";
  kind: "not-started" | "incomplete";
  guestName: string;
  villa: string;
  dates: string;
  daysToArrival: number;
  link: string;
}): { html: string; text: string } {
  const es = o.lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const first = (o.guestName || "").trim().split(/\s+/)[0] || "";
  const title = o.kind === "incomplete" ? t("You're almost done", "Ya casi terminas") : t("Your arrival guide is waiting", "Tu guía de llegada te espera");
  const days = o.daysToArrival;
  const when = es ? `en ${days} ${days === 1 ? "día" : "días"}` : `in ${days} ${days === 1 ? "day" : "days"}`;
  const body =
    o.kind === "incomplete"
      ? t(
          `Hi ${first}, you started your arrival guide for ${o.villa} but haven't sent it yet. Your answers are saved: use the button below to continue right where you left off. It only takes a few minutes.`,
          `Hola ${first}, empezaste tu guía de llegada para ${o.villa} pero todavía no la envías. Tus respuestas están guardadas: usa el botón de abajo para continuar donde te quedaste. Solo toma unos minutos.`
        )
      : t(
          `Hi ${first}, your stay at ${o.villa} is ${when}. Please fill in your arrival guide so we can prepare everything: your group, flights, meals, golf carts and anything you'd like to book. It takes about 5 minutes.`,
          `Hola ${first}, tu estancia en ${o.villa} es ${when}. Llena tu guía de llegada para que preparemos todo: tu grupo, vuelos, comidas, carritos de golf y lo que quieras reservar. Toma unos 5 minutos.`
        );
  const buttonText = o.kind === "incomplete" ? t("Continue my arrival guide", "Continuar mi guía de llegada") : t("Fill in my arrival guide", "Llenar mi guía de llegada");
  const btn = htmlButton;
  const html = letter({
    lang: o.lang,
    preheader: `${o.villa} · ${o.dates}`,
    body:
      head(t(`Hi ${first},`, `Hola ${first}:`)) +
      para(esc(noGreeting(body))) +
      card(o.villa, esc(o.dates)) +
      btn(o.link, buttonText) +
      para(esc(t("If you have any questions, just reply to this email.", "Si tienes alguna pregunta, solo responde a este correo."))),
  });
  const text = `${title}\n\n${body}\n\n${o.villa} · ${o.dates}\n\n${buttonText}: ${o.link}`;
  return { html, text };
}

/** Reminder for a guest who sent the guide but left the menu and/or activities for later. */
export function renderPendingReminderEmail(o: {
  lang: "en" | "es";
  items: ("menu" | "activities")[];
  guestName: string;
  villa: string;
  dates: string;
  deadline: string; // "Wednesday, December 30" / "miércoles 30 de diciembre"
  late: boolean; // the deadline already passed
  link: string;
}): { html: string; text: string } {
  const es = o.lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const first = (o.guestName || "").trim().split(/\s+/)[0] || "";
  const menu = o.items.includes("menu");
  const acts = o.items.includes("activities");
  const what = menu && acts
    ? t("the menu and your celebrations & activities", "el menú y sus celebraciones y actividades")
    : menu ? t("the menu", "el menú") : t("your celebrations & activities", "sus celebraciones y actividades");
  const body = o.late
    ? t(
        `Hi ${first}, thank you for sending your arrival guide for ${o.villa}. We still need ${what}. Please choose ${menu && !acts ? "the dishes" : "them"} as soon as you can, so we can get everything ready${menu ? " and the cook can plan the shopping" : ""}.`,
        `Hola ${first}, gracias por enviar tu guía de llegada para ${o.villa}. Todavía nos falta ${what}. Elígelo lo antes posible para tener todo listo${menu ? " y que la cocinera pueda planear las compras" : ""}.`
      )
    : t(
        `Hi ${first}, thank you for sending your arrival guide for ${o.villa}. You told us your group would decide ${what} later. Please choose by ${o.deadline}, so we have time to prepare everything${menu ? " and the cook can plan the shopping" : ""}. It only takes a few minutes, from the same link.`,
        `Hola ${first}, gracias por enviar tu guía de llegada para ${o.villa}. Nos dijiste que tu grupo decidiría ${what} después. Elígelo a más tardar el ${o.deadline}, para tener tiempo de preparar todo${menu ? " y que la cocinera planee las compras" : ""}. Solo toma unos minutos, desde el mismo enlace.`
      );
  const buttonText = menu ? t("Choose the menu", "Elegir el menú") : t("Add celebrations & activities", "Agregar celebraciones y actividades");
  const html = letter({
    lang: o.lang,
    preheader: o.late ? `${o.villa} · ${o.dates}` : t(`Please choose by ${o.deadline}`, `Elígelo a más tardar el ${o.deadline}`),
    body:
      head(t(`Hi ${first},`, `Hola ${first}:`)) +
      para(esc(noGreeting(body))) +
      card(o.villa, esc(o.dates), o.late ? [] : [[t("Choose by", "Elígelo antes del"), esc(o.deadline)]]) +
      htmlButton(o.link, buttonText) +
      (menu && acts ? para(esc(t("After the menu, you'll find celebrations & activities two steps ahead.", "Después del menú, encuentras celebraciones y actividades dos pasos más adelante."))) : "") +
      para(esc(t("If you have any questions, just reply to this email.", "Si tienes alguna pregunta, solo responde a este correo."))),
  });
  const text = `${body}\n\n${o.villa} · ${o.dates}\n\n${buttonText}: ${o.link}`;
  return { html, text };
}

// ─── Grocery list ────────────────────────────────────────────────────────────

const subjectDates = (lang: "en" | "es", checkIn: string, checkOut: string) => {
  const es = lang === "es";
  const at = (iso: string) => new Date(`${iso}T12:00:00`);
  const sameYear = checkIn.slice(0, 4) === checkOut.slice(0, 4);
  const fmt = (iso: string, year: boolean) =>
    at(iso).toLocaleDateString(es ? "es-MX" : "en-US", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) }).replace(/\./g, "");
  return `${fmt(checkIn, !sameYear)} – ${fmt(checkOut, true)}`;
};

/** "Name - Property - 4 ene – 7 ene 2027" (Spanish dates unless lang = "en") */
export function grocerySubject(guestName: string, villa: string, checkIn: string, checkOut: string, lang: "en" | "es" = "es"): string {
  return [guestName, villa, subjectDates(lang, checkIn, checkOut)].filter((x) => String(x || "").trim()).join(" - ");
}

/** To concierge@ when a guest sends (or updates) their grocery list. Spanish. */
export function renderGroceryReceivedEmail(o: {
  guestName: string;
  villa: string;
  dates: string;
  updated: boolean;
  party: string;
  allergies: string;
  listText: string;
  count: number;
  panelLink: string;
}): { html: string; text: string } {
  const title = o.updated ? "Lista de despensa actualizada" : "Lista de despensa recibida";
  const intro = o.updated
    ? `${o.guestName} envió una nueva versión de su lista de despensa. Reemplaza a la anterior.`
    : `${o.guestName} envió su lista de despensa.`;
  const facts = [
    `${o.count} artículo${o.count === 1 ? "" : "s"}`,
    o.party ? `Huéspedes: ${o.party}` : "",
    o.allergies ? `Alergias / dieta: ${o.allergies}` : "",
  ].filter(Boolean);

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:${CREAM}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM}">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${SAND}">
    <tr><td style="background:${NAVY};padding:26px 32px">
      <p style="margin:0;font:600 11px/1.4 ${SANS};letter-spacing:3px;color:${GOLD}">CONCIERGE · DESPENSA</p>
      <p style="margin:10px 0 0;font:normal 26px/1.2 ${SERIF};color:#ffffff">${esc(title)}</p>
    </td></tr>
    <tr><td style="padding:24px 32px 0">
      <p style="margin:0;font:15px/1.6 ${SANS};color:${TEXT}">${esc(intro)}</p>
      <p style="margin:14px 0 0;font:normal 20px/1.25 ${SERIF};color:${NAVY}">${esc(o.villa)}</p>
      <p style="margin:2px 0 0;font:14px/1.5 ${SANS};color:${TEXT}">${esc(o.dates)}</p>
      <p style="margin:10px 0 0;font:14px/1.6 ${SANS};color:${MUTED}">${facts.map(esc).join("<br>")}</p>
    </td></tr>
    <tr><td align="center" style="padding:24px 32px 8px">
      <a href="${esc(o.panelLink)}" style="display:inline-block;background:${NAVY};color:#ffffff;text-decoration:none;font:600 13px/1 ${SANS};letter-spacing:2px;text-transform:uppercase;padding:15px 26px">Ver e imprimir la lista</a>
    </td></tr>
    <tr><td style="padding:16px 32px 28px">
      <div style="background:${CREAM};padding:16px 18px;font:13.5px/1.6 ${SANS};color:${TEXT};white-space:pre-wrap">${esc(o.listText)}</div>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  const text = `${title}\n\n${intro}\n${o.villa} · ${o.dates}\n${facts.join("\n")}\n\n${o.listText}\n\nVer e imprimir: ${o.panelLink}`;
  return { html, text };
}

/** To the guest: we still need their grocery list (they asked for pre-stocking). */
export function renderGroceryReminderEmail(o: {
  lang: "en" | "es";
  guestName: string;
  villa: string;
  dates: string;
  deadline: string; // "Wednesday, December 30" / "miércoles 30 de diciembre"
  late: boolean; // the deadline already passed
  link: string;
  /** Late-fee notice: "warn" (6–5 days before) or "applies" (deadline passed). Omitted when there's no late fee. */
  fee?: { stage: "warn" | "applies"; normal: number; late: number; pct: number };
}): { html: string; text: string } {
  const es = o.lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const first = (o.guestName || "").trim().split(/\s+/)[0] || "";
  const title = t("Your grocery list", "Tu lista de despensa");
  const body = o.late
    ? t(
        `Hi ${first}, you asked us to stock ${o.villa} before you arrive, and we haven't received your grocery list yet. Please send it as soon as you can so we have time to shop for everything.`,
        `Hola ${first}, nos pediste llenar la despensa de ${o.villa} antes de tu llegada y todavía no recibimos tu lista. Mándala lo antes posible para tener tiempo de comprar todo.`
      )
    : t(
        `Hi ${first}, you asked us to stock ${o.villa} before you arrive. To have everything ready, we need your grocery list by ${o.deadline}. Pick what you'd like and send it in a couple of minutes.`,
        `Hola ${first}, nos pediste llenar la despensa de ${o.villa} antes de tu llegada. Para tener todo listo, necesitamos tu lista a más tardar el ${o.deadline}. Elige lo que quieras y mándala en un par de minutos.`
      );
  const buttonText = t("Choose my groceries", "Elegir mi despensa");
  const btnG = htmlButton;
  const n = (x: number) => x.toLocaleString("en-US");
  const feeNote = !o.fee
    ? ""
    : o.fee.stage === "warn"
      ? t(
          `Please note: if we don't receive your grocery list at least 5 days before your arrival (by ${o.deadline}), the grocery shopping fee increases to MXN ${n(o.fee.late)} instead of MXN ${n(o.fee.normal)} (plus ${o.fee.pct}% of the store receipts).`,
          `Importante: si no recibimos tu lista de despensa al menos 5 días antes de tu llegada (a más tardar el ${o.deadline}), la tarifa de compras sube a MXN ${n(o.fee.late)} en lugar de MXN ${n(o.fee.normal)} (más el ${o.fee.pct}% de los tickets).`
        )
      : t(
          `Since there are now less than 5 days before your arrival, the grocery shopping fee is MXN ${n(o.fee.late)} instead of MXN ${n(o.fee.normal)} (plus ${o.fee.pct}% of the store receipts).`,
          `Como ya faltan menos de 5 días para tu llegada, la tarifa de compras es de MXN ${n(o.fee.late)} en lugar de MXN ${n(o.fee.normal)} (más el ${o.fee.pct}% de los tickets).`
        );

  const html = letter({
    lang: o.lang,
    preheader: o.late ? `${o.villa} · ${o.dates}` : t(`Send it by ${o.deadline}`, `Envíala a más tardar el ${o.deadline}`),
    body:
      head(t(`Hi ${first},`, `Hola ${first}:`)) +
      para(esc(noGreeting(body))) +
      card(o.villa, esc(o.dates), o.late ? [] : [[t("Send it by", "Envíala antes del"), esc(o.deadline)]]) +
      (feeNote ? para(`<b style="color:${NAVY}">${esc(feeNote)}</b>`) : "") +
      btnG(o.link, buttonText) +
      para(esc(t("Changed your mind about groceries? Just reply to this email.", "¿Ya no quieres el servicio de despensa? Solo responde a este correo."))),
  });
  const text = `${title}\n\n${body}${feeNote ? `\n\n${feeNote}` : ""}\n\n${o.villa} · ${o.dates}\n\n${buttonText}: ${o.link}`;
  return { html, text };
}


/** To someone in another family of the group: the main guest asked us to let them send their own grocery list.
 *  Also the reminder when it hasn't arrived (reminder: true). Everything goes on the main guest's bill. */
export function renderGroceryInviteEmail(o: {
  lang: "en" | "es";
  name: string; // who gets it
  mainGuest: string; // who added them
  villa: string;
  dates: string;
  deadline: string;
  late: boolean;
  reminder: boolean;
  link: string;
}): { html: string; text: string } {
  const es = o.lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const first = (o.name || "").trim().split(/\s+/)[0] || "";
  const main = (o.mainGuest || "").trim();
  const intro = o.reminder
    ? o.late
      ? t(
          `We haven't received your family's grocery list for ${o.villa} yet. Please send it as soon as you can so we have time to shop for everything.`,
          `Todavía no recibimos la lista de despensa de tu familia para ${o.villa}. Mándala lo antes posible para tener tiempo de comprar todo.`
        )
      : t(
          `Just a reminder: we still need your family's grocery list for ${o.villa}.`,
          `Te recordamos que todavía necesitamos la lista de despensa de tu familia para ${o.villa}.`
        )
    : t(
        `${main} asked us to let you choose your family's groceries for your stay at ${o.villa}. We shop and stock the villa before you arrive.`,
        `${main} nos pidió que tú elijas la despensa de tu familia para su estancia en ${o.villa}. Hacemos las compras y llenamos la despensa antes de que lleguen.`
      );
  const how = t(
    `Pick what you'd like and send your list${o.late ? "" : ` by ${o.deadline}`}. It's added to the group's account with ${main}, so there's nothing to pay now.`,
    `Elige lo que quieras y manda tu lista${o.late ? "" : ` a más tardar el ${o.deadline}`}. Se suma a la cuenta del grupo con ${main}, así que no tienes que pagar nada ahora.`
  );
  const buttonText = t("Choose our groceries", "Elegir nuestra despensa");
  const html = letter({
    lang: o.lang,
    preheader: o.late ? `${o.villa} · ${o.dates}` : t(`Send it by ${o.deadline}`, `Envíala a más tardar el ${o.deadline}`),
    body:
      head(t(`Hi ${first},`, `Hola ${first}:`)) +
      para(esc(intro)) +
      para(esc(how)) +
      card(o.villa, esc(o.dates), o.late ? [] : [[t("Send it by", "Envíala antes del"), esc(o.deadline)]]) +
      htmlButton(o.link, buttonText) +
      para(esc(t("Any questions? Just reply to this email.", "¿Tienes alguna duda? Solo responde a este correo."))),
  });
  const text = `${t(`Hi ${first},`, `Hola ${first}:`)}\n\n${intro}\n\n${how}\n\n${o.villa} · ${o.dates}\n\n${buttonText}: ${o.link}`;
  return { html, text };
}

// ─── Daily summary of the guests' changes (for the concierge) ──────────────────

export type DigestEntry = { guest: string; villa: string; dates: string; bookingId: string; panelLink: string; changes: GuideChange[] };

/** One email a day with every change the guests made to their arrival guides (Spanish, for the team). */
export function renderChangeDigest(rawEntries: DigestEntry[], day: string): { subject: string; html: string; text: string } {
  // Days and months with a capital letter ("Dom 10 de Ene")
  const cap = (x: string) =>
    x
      .replace(/(^|[^a-záéíóúñ])(lun|mar|mié|jue|vie|sáb|dom)(\.?,?\s+\d)/gi, (_m, p: string, w: string, r: string) => p + w.charAt(0).toUpperCase() + w.slice(1) + r)
      .replace(/(\d\s+de\s+)(ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)/gi, (_m, p: string, w: string) => p + w.charAt(0).toUpperCase() + w.slice(1));
  const entries = rawEntries.map((e) => ({ ...e, changes: e.changes.map((c) => ({ ...c, added: c.added.map(cap), removed: c.removed.map(cap) })) }));
  const n = entries.length;
  const subject = `Cambios en guías de llegada · ${day} · ${n} ${n === 1 ? "huésped" : "huéspedes"}`;
  const block = (e: DigestEntry) => `
    <tr><td style="padding:18px 28px 0">
      <p style="margin:0;font:normal 20px/1.3 ${SERIF};color:${NAVY}">${esc(e.guest)}</p>
      <p style="margin:2px 0 8px;font:13px/1.5 ${SANS};color:${MUTED}">${esc([e.villa, e.dates, e.bookingId].filter(Boolean).join(" · "))} · <a href="${esc(e.panelLink)}" style="color:${NAVY}">Abrir en el panel</a></p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF6E8;border-left:3px solid #C7782A"><tr><td style="padding:10px 16px">
        ${e.changes
          .map(
            (c) =>
              `<p style="margin:8px 0 2px;font:600 13px/1.4 ${SANS};color:${NAVY}">${esc(c.section)}</p>` +
              c.added.map((x) => `<p style="margin:2px 0;font:14px/1.5 ${SANS};color:#1F6B3A"><b>+ Nuevo:</b> ${esc(x)}</p>`).join("") +
              c.removed.map((x) => `<p style="margin:2px 0;font:14px/1.5 ${SANS};color:#A23B2A"><b>− Antes:</b> <span style="text-decoration:line-through">${esc(x)}</span></p>`).join("")
          )
          .join("")}
      </td></tr></table>
    </td></tr>`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:${CREAM}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM}"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${SAND}">
    <tr><td style="background:${NAVY};padding:22px 28px">
      <p style="margin:0;font:600 11px/1.4 ${SANS};letter-spacing:3px;color:${GOLD}">BEYOND TRAVELING · CONCIERGE</p>
      <p style="margin:8px 0 0;font:normal 26px/1.2 ${SERIF};color:#ffffff">Cambios del día en las guías</p>
      <p style="margin:4px 0 0;font:13px/1.4 ${SANS};color:#C9D3E0">${esc(day)} · ${n} ${n === 1 ? "huésped cambió" : "huéspedes cambiaron"} su guía</p>
    </td></tr>
    <tr><td style="padding:18px 28px 0"><p style="margin:0;font:14px/1.6 ${SANS};color:${TEXT}">Esto es lo que cambió desde el último aviso. En el panel, cada servicio que cambió sigue marcado hasta que actualices su estado.</p></td></tr>
    ${entries.map(block).join("")}
    <tr><td style="padding:22px 28px 24px"><p style="margin:0;font:12px/1.5 ${SANS};color:${MUTED}">Beyond Traveling Concierge · resumen automático diario (6 pm)</p></td></tr>
  </table>
</td></tr></table></body></html>`;
  const text = [
    `Cambios del día en las guías · ${day}`,
    ...entries.map((e) => [``, `${e.guest} · ${e.villa} · ${e.dates}`, ...e.changes.flatMap((c) => [`  ${c.section}`, ...c.added.map((x) => `   + ${x}`), ...c.removed.map((x) => `   − ${x}`)]), `  ${e.panelLink}`].join("\n")),
  ].join("\n");
  return { subject, html, text };
}


// ─── Deposit to book services with suppliers ─────────────────────────────────

export type DepositItem = { name: string; when: string; price: number; deposit: number; cancelUntil: string };

/** To the guest: confirm the services, accept the cancellation policy and pay the deposit. */
export function renderDepositRequestEmail(o: {
  lang: "en" | "es";
  guestName: string;
  villa: string;
  dates: string;
  items: DepositItem[];
  total: number;
  link: string;
  highDemand: boolean;
}): { subject: string; html: string; text: string } {
  const es = o.lang === "es";
  const t = (en: string, esText: string) => (es ? esText : en);
  const first = (o.guestName || "").trim().split(/\s+/)[0] || "";
  const money = (n: number) => `MXN ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const body = t(
    `Hi ${first}, good news: we checked availability and prices for the services you asked for at ${o.villa}. To book them with our suppliers, we need you to confirm them, accept the cancellation policy and pay a 50% deposit (the rest is charged at check-out).`,
    `Hola ${first}, buenas noticias: ya revisamos la disponibilidad y los precios de los servicios que pediste para ${o.villa}. Para reservarlos con nuestros proveedores, necesitamos que los confirmes, aceptes la política de cancelación y pagues un depósito del 50% (el resto se cobra en el check-out).`
  );
  const rows = o.items.map((x) => [
    x.name,
    `${esc(x.when)}<br><span style="color:${GREY}">${esc(t("Deposit", "Depósito"))}: <b style="color:${NAVY}">${esc(money(x.deposit))}</b> ${esc(t("of", "de"))} ${esc(money(x.price))} · ${esc(t("free cancellation until", "cancelación sin cargo hasta el"))} ${esc(x.cancelUntil)}</span>`,
  ] as [string, string]);
  const subject = `${t("Confirm your services", "Confirma tus servicios")} · ${o.villa} · ${o.dates}`;
  const html = letter({
    lang: o.lang,
    preheader: t(`Deposit to book: ${money(o.total)}`, `Depósito para reservar: ${money(o.total)}`),
    body:
      head(t(`Hi ${first},`, `Hola ${first}:`)) +
      para(esc(noGreeting(body))) +
      card(o.villa, esc(o.dates), [...rows, [t("Total deposit", "Depósito total"), `<b style="color:${NAVY}">${esc(money(o.total))}</b>`]]) +
      para(
        esc(
          o.highDemand
            ? t(
                "Your stay is in a high-demand week: suppliers turn other guests away to hold your booking. Changes and cancellations are free until 5 days before each service; after that, the deposit is kept.",
                "Tu estancia es en semana de alta demanda: los proveedores rechazan a otros clientes para apartar tu reservación. Los cambios y cancelaciones son sin cargo hasta 5 días antes de cada servicio; después, se retiene el depósito."
              )
            : t(
                "Changes and cancellations are free until the date shown for each service; after that, or if you don't show up, the deposit is kept.",
                "Los cambios y cancelaciones son sin cargo hasta la fecha indicada en cada servicio; después, o si no te presentas, se retiene el depósito."
              )
        )
      ) +
      htmlButton(o.link, t("Confirm and pay the deposit", "Confirmar y pagar el depósito")) +
      para(esc(t("Your services are booked once we receive the deposit. If you have any questions, just reply to this email.", "Tus servicios quedan reservados en cuanto recibamos el depósito. Si tienes alguna pregunta, solo responde a este correo."))),
  });
  const text = `${body}\n\n${o.items.map((x) => `- ${x.name} · ${x.when} · ${t("deposit", "depósito")} ${money(x.deposit)} (${t("free cancellation until", "sin cargo hasta el")} ${x.cancelUntil})`).join("\n")}\n${t("Total deposit", "Depósito total")}: ${money(o.total)}\n\n${o.link}`;
  return { subject, html, text };
}
