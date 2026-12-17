// How guests pay Beyond Traveling: wire transfer or a secure card link (+4%).
// Same bank account for Beyond Traveling and Mexican Reserve (as in the payment reminders).

export const CARD_FEE_PCT = 4;

export const WIRE_DETAILS: [string, string, string][] = [
  ["Bank", "Banco", "Banco del Bajío"],
  ["Account holder", "Titular", "Beyond Traveling S. de R.L. de C.V."],
  ["Beneficiary address", "Dirección del beneficiario", "Mango Paraíso Q11, Flamingos, Bahía de Banderas, CP 63732"],
  ["Account number", "Número de cuenta", "496 340 6604 01"],
  ["CLABE", "CLABE", "0305 7890 0046 7553 35"],
  ["SWIFT / BIC", "SWIFT / BIC", "BJIOMXMLXXX"],
  ["Bank address", "Dirección del banco", "Av. Manuel J Clouthier 402 Col. Jardines del Campestre, León Guanajuato CP 37128"],
  ["Currency", "Moneda", "USD"],
];

/** Payment links pasted by the concierge (one per line, or separated by spaces). */
export const linksOf = (text: string | null | undefined) =>
  String(text || "").split(/\s+/).map((x) => x.trim()).filter((x) => /^https?:\/\/\S+$/i.test(x));
