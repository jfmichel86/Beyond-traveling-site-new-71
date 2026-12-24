// ─────────────────────────────────────────────────────────────
// Concierge "Servicios" view: which supplier category each service belongs to.
// Services from the arrival guide are recognized by their key; services the
// concierge adds by hand ("manual-…") and activities by their name/detail.
// Shared by the server page and the client board (no server imports).
// ─────────────────────────────────────────────────────────────

import type { ConciergeService } from "@/lib/conciergeServices";

/** Fixed groups, or "act:<activity>" for each kind of activity guests ask for (surf, yacht…). */
export type ServiceCategory = string;

/** Fixed groups, in this order. A filter only shows up when some rental has that service. */
export const CATEGORIES: { key: ServiceCategory; label: string }[] = [
  { key: "transfers", label: "Traslados" },
  { key: "carts", label: "Carritos de golf" },
  { key: "grocery", label: "Despensa" },
  { key: "meals", label: "Comidas en la villa" },
  { key: "spa", label: "Masajes y spa" },
  { key: "dining", label: "Reservaciones de restaurante" },
  { key: "celebrations", label: "Celebraciones" },
  { key: "access", label: "Tarjetas de acceso" },
  { key: "baby", label: "Artículos para bebé" },
  { key: "other", label: "Otros" },
];

const NAME_RULES: [ServiceCategory, RegExp][] = [
  ["transfers", /traslado|transfer|transporte|transportaci[oó]n|transportation|shuttle|chofer|driver|camioneta|van\b|suburban|sprinter/i],
  ["carts", /carrito|golf cart/i],
  ["grocery", /despensa|grocer|s[uú]per\b|supermercado/i],
  ["spa", /masaje|massage|\bspa\b|facial|manicure|pedicure|temazcal/i],
  ["dining", /reservaci[oó]n para (cenar|comer)|(dinner|lunch) reservation|restaurante|restaurant/i],
  ["meals", /cena en la villa|comida en la villa|desayuno|dinner at the villa|lunch at the villa|breakfast|\bchef\b|cociner/i],
  ["celebrations", /celebraci[oó]n|cumplea|aniversario|birthday|anniversary|propuesta|proposal/i],
  ["access", /tarjetas? de acceso|access card/i],
  ["baby", /beb[eé]|baby|cuna\b|crib/i],
];

/** activity = the guide's activity for "act-…" services (e.g. "Surf Experiences"), to give each its own filter. */
export function categoryOf(s: Pick<ConciergeService, "key" | "name" | "detail">, activity?: string): ServiceCategory {
  const k = s.key || "";
  if (/^(arr|dep)-/.test(k)) return "transfers";
  if (/^cart-/.test(k)) return "carts";
  if (k === "grocery") return "grocery";
  if (/^(breakfast|lunch|dinner)-/.test(k) || k === "chef-menu") return "meals";
  if (/^cel-/.test(k)) return "celebrations";
  if (k === "access-cards") return "access";
  if (k === "baby-items") return "baby";
  if (k === "late-checkout") return "other";
  const text = `${s.name} ${s.detail}`;
  for (const [cat, re] of NAME_RULES) if (re.test(text)) return cat;
  if (/^act-/.test(k)) return `act:${activity || s.name}`;
  return "other";
}
