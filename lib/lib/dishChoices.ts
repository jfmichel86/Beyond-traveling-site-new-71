// ─────────────────────────────────────────────────────────────
// Dishes that leave something open ("with eggs OR chicken"): what the guest has to choose,
// so the concierge knows what to buy. Used by the arrival guide's menu, the emails, the panel
// and the itinerary. To add one: use the dish's exact English title from lib/villaDiningMenu.ts.
// Every group needs at least one option; the guest can choose several (e.g. eggs and chicken).
// ─────────────────────────────────────────────────────────────

type L = { en: string; es: string };
export type ChoiceOption = L & { key: string };
export type ChoiceGroup = { key: string; label: L; options: ChoiceOption[] };
export type DishChoice = {
  /** Name without the "or", used once the guest has chosen: "Chilaquiles (green salsa, chicken)". */
  short?: L;
  groups: ChoiceGroup[];
};
/** What the guest chose: group key → option keys. */
export type Choices = Record<string, string[]>;

const o = (key: string, en: string, es: string): ChoiceOption => ({ key, en, es });
const g = (key: string, en: string, es: string, ...options: ChoiceOption[]): ChoiceGroup => ({ key, label: { en, es }, options });

const EGGS = o("eggs", "eggs", "huevo");
const CHEESE = o("cheese", "cheese", "queso");
const CHICKEN = o("chicken", "chicken", "pollo");
const BEEF = o("beef", "beef", "res");
const VEG = o("vegetables", "vegetables", "verduras");
const FISH = o("fish", "fish", "pescado");
const SHRIMP = o("shrimp", "shrimp", "camarón");
const GARLIC = o("garlic", "garlic-style", "al mojo de ajo");
const DIABLA = o("diabla", "diabla-style (spicy)", "a la diabla (picante)");
const BREADED = o("breaded", "breaded", "empanizado");

export const DISH_CHOICES: Record<string, DishChoice> = {
  // Breakfast
  "Red or Green Chilaquiles with Eggs or Chicken": {
    short: { en: "Chilaquiles", es: "Chilaquiles" },
    groups: [g("salsa", "Salsa", "Salsa", o("red", "red salsa", "salsa roja"), o("green", "green salsa", "salsa verde")), g("with", "With", "Con", EGGS, CHICKEN)],
  },
  "Eggs Any Style": {
    short: { en: "Eggs", es: "Huevos" },
    groups: [g("style", "How would you like them?", "¿Cómo los prefieres?", o("scrambled", "scrambled", "revueltos"), o("fried", "fried", "estrellados"), o("omelette", "omelette", "omelette"), o("whites", "egg whites", "solo claras"))],
  },
  "Enfrijoladas": { groups: [g("filling", "Filling", "Relleno", EGGS, CHEESE, CHICKEN)] },
  "Quesadillas": { groups: [g("filling", "Filling", "Relleno", o("cheese", "just cheese", "solo queso"), o("mushrooms", "mushrooms", "champiñones"), VEG, CHICKEN)] },
  "Smoked Salmon Toast or Bagel": {
    short: { en: "Smoked Salmon", es: "Salmón Ahumado" },
    groups: [g("bread", "Served on", "Servido en", o("toast", "toast", "pan tostado"), o("bagel", "bagel", "bagel"))],
  },
  "Waffles": { groups: [g("topping", "Topping", "Con", o("maple", "maple syrup", "miel de maple"), o("nutella", "Nutella", "Nutella"), o("berries", "berries", "frutos rojos"))] },
  "Açaí or Smoothie Bowl": {
    short: { en: "Breakfast Bowl", es: "Bowl de Desayuno" },
    groups: [g("base", "Which one?", "¿Cuál?", o("acai", "açaí", "açaí"), o("smoothie", "smoothie", "smoothie"))],
  },
  // Lunch
  "Refried or Whole Beans": {
    short: { en: "Beans", es: "Frijoles" },
    groups: [g("style", "Which ones?", "¿Cuáles?", o("refried", "refried", "refritos"), o("whole", "whole", "de la olla"))],
  },
  "Green or Black Aguachile": {
    short: { en: "Aguachile", es: "Aguachile" },
    groups: [g("sauce", "Which one?", "¿Cuál?", o("green", "green", "verde"), o("black", "black", "negro"))],
  },
  "Baja Fish or Shrimp Tacos": { short: { en: "Baja Tacos", es: "Tacos Baja" }, groups: [g("with", "With", "De", FISH, SHRIMP)] },
  "Mexican Tacos": { groups: [g("meat", "Meat", "Carne", o("arrachera", "arrachera (beef)", "arrachera"), o("pastor", "pastor (pork)", "pastor"), CHICKEN)] },
  "Fajitas": { groups: [g("with", "With", "De", BEEF, CHICKEN, SHRIMP)] },
  "Mexican Bowl": { groups: [g("with", "With", "Con", CHICKEN, SHRIMP)] },
  "Club Sandwich or Turkey Panini": {
    short: { en: "Sandwich", es: "Sándwich" },
    groups: [g("which", "Which one?", "¿Cuál?", o("club", "club sandwich", "club sándwich"), o("panini", "turkey panini", "panini de pavo"))],
  },
  // Dinner
  "Mexican Antojitos": {
    groups: [
      g("type", "Which ones?", "¿Cuáles?", o("sopes", "sopes", "sopes"), o("enchiladas", "enchiladas", "enchiladas"), o("tostadas", "tostadas", "tostadas"), o("huaraches", "huaraches", "huaraches"), o("flautas", "flautas", "flautas")),
      g("with", "With", "Con", o("tinga", "chicken tinga", "tinga de pollo"), o("pork", "pork", "cerdo"), BEEF),
    ],
  },
  "Stuffed Poblano Peppers": { groups: [g("filling", "Filling", "Relleno", CHEESE, BEEF, CHICKEN, VEG)] },
  "Fish to Taste": { short: { en: "Fish", es: "Pescado" }, groups: [g("style", "How would you like it?", "¿Cómo lo prefieres?", GARLIC, DIABLA, BREADED)] },
  "Shrimp to Taste": {
    short: { en: "Shrimp", es: "Camarones" },
    groups: [g("style", "How would you like them?", "¿Cómo los prefieres?", GARLIC, o("coconut", "coconut", "al coco"), DIABLA, o("mummy", "mummy-style", "momia"), o("breaded", "breaded", "empanizados"))],
  },
  "Zarandeado-Style Seafood": { groups: [g("with", "Which seafood?", "¿Cuáles mariscos?", FISH, SHRIMP, o("octopus", "octopus", "pulpo"))] },
  "Garlic Fish Fillet or Shrimp": { short: { en: "Garlic Seafood", es: "Al Ajo" }, groups: [g("with", "Which one?", "¿Cuál?", o("fish", "fish fillet", "filete de pescado"), o("shrimp", "shrimp", "camarones"))] },
  "Pasta": {
    groups: [g("sauce", "Sauce", "Salsa", o("marinara", "marinara", "marinara"), o("alfredo", "Alfredo", "Alfredo"), o("bolognese", "bolognese", "boloñesa"), o("mushroom", "mushroom", "champiñones"), o("shrimp", "shrimp", "camarón"))],
  },
  "Seafood Pasta": {
    groups: [g("with", "With", "Con", SHRIMP, FISH), g("sauce", "Sauce", "Salsa", o("garlic", "garlic sauce", "salsa de ajo"), o("tomato", "tomato sauce", "salsa de jitomate"), o("creamy", "creamy sauce", "salsa de crema"))],
  },
  // Children
  "Pasta with Butter, Tomato Sauce, or Alfredo": {
    short: { en: "Kids' Pasta", es: "Pasta para Niños" },
    groups: [g("sauce", "With", "Con", o("butter", "butter", "mantequilla"), o("tomato", "tomato sauce", "salsa de jitomate"), o("alfredo", "Alfredo", "Alfredo"))],
  },
};

/** Groups of this dish the guest hasn't chosen yet. */
export const openChoices = (p: { dish: string; choices?: Choices }): ChoiceGroup[] =>
  (DISH_CHOICES[p.dish]?.groups || []).filter((x) => !x.options.some((y) => (p.choices?.[x.key] || []).includes(y.key)));

/** "green salsa, eggs + chicken" · "" when nothing is chosen (or the dish has nothing to choose). */
export const choicesText = (p: { dish: string; choices?: Choices }, es = false): string =>
  (DISH_CHOICES[p.dish]?.groups || [])
    .map((x) => x.options.filter((y) => (p.choices?.[x.key] || []).includes(y.key)).map((y) => (es ? y.es : y.en)).join(" + "))
    .filter(Boolean)
    .join(", ");

/** Name to show: the short one once everything is chosen, else null (use the menu's name). */
export const chosenName = (p: { dish: string; choices?: Choices }, es = false): string | null => {
  const c = DISH_CHOICES[p.dish];
  return c?.short && !openChoices(p).length ? (es ? c.short.es : c.short.en) : null;
};

/** Only known groups and options (saved answers come from the guest's browser). */
export function cleanChoices(dish: string, v: unknown): Choices | undefined {
  if (!v || typeof v !== "object") return undefined;
  const out: Choices = {};
  for (const x of DISH_CHOICES[dish]?.groups || []) {
    const list = (v as Record<string, unknown>)[x.key];
    const ok = Array.isArray(list) ? x.options.filter((y) => list.includes(y.key)).map((y) => y.key) : [];
    if (ok.length) out[x.key] = ok;
  }
  return Object.keys(out).length ? out : undefined;
}

// ── Juice that always comes with breakfast: chosen once for the whole stay ──
export const JUICES: ChoiceOption[] = [o("orange", "orange juice", "jugo de naranja"), o("green", "green juice", "jugo verde")];
/** "orange juice + green juice" · "" when not chosen. */
export const juiceText = (juice: unknown, es = false): string =>
  Array.isArray(juice) ? JUICES.filter((x) => juice.includes(x.key)).map((x) => (es ? x.es : x.en)).join(" + ") : "";
