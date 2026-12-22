// House Notes: printed at the end of every itinerary (internal and guest versions).
// Edit the texts here and they change in all of them.
// only: "managed" = the villas we manage · "partner" = Mexican Reserve properties we don't manage (their staff hours vary).

/** Who guests of the villas we manage call for a real emergency at night (water leak, power cut…).
 *  The other properties have their own maintenance team: their contact is saved in the panel ("Incluido en la renta"). */
export const EMERGENCY_CONTACT = { name: "Andrés", phone: "+52 322 129 2966" };

export type HouseNote = { en: string; es: string; strong?: boolean; only?: "managed" | "partner"; /** adds the emergency contact as a link to call */ call?: boolean };

export const HOUSE_NOTES: HouseNote[] = [
  {
    only: "managed",
    en: "Staff hours are from 8:00 am to 4:00 pm every day. Extra hours have an additional cost.",
    es: "El horario del personal es de 8:00 am a 4:00 pm todos los días. Las horas extra tienen un costo adicional.",
  },
  {
    only: "partner",
    en: "Staff hours depend on the property. Your concierge will confirm them.",
    es: "El horario del personal depende de la propiedad. Tu concierge te lo confirmará.",
  },
  {
    en: "Your concierge is available from 8:00 am to 8:00 pm by WhatsApp or phone. Messages sent after 8:00 pm will be answered the next morning, so please let us know your requests in advance.",
    es: "Tu concierge te atiende de 8:00 am a 8:00 pm por WhatsApp o teléfono. Los mensajes que mandes después de las 8:00 pm se responden a la mañana siguiente, así que cuéntanos con tiempo lo que necesites.",
  },
  {
    call: true, // left out when there is no contact for the property
    en: "For a real emergency at the property outside those hours, like a water leak or a power cut, call",
    es: "Para una emergencia real en la propiedad fuera de ese horario, como una fuga de agua o un corte de luz, llama a",
  },
  {
    strong: true,
    en: "Tips for the staff are not mandatory, but they are suggested and highly appreciated. We suggest 10% of the total base rental amount, to be divided among the staff members.",
    es: "Las propinas para el personal no son obligatorias, pero se sugieren y se agradecen mucho. Sugerimos el 10% del monto base total de la renta, para repartir entre el personal.",
  },
];

export type EmergencyContact = { name: string; phone: string };
export const houseNotes = (partner: boolean, contact: EmergencyContact | null) =>
  HOUSE_NOTES.filter((x) => (!x.only || x.only === (partner ? "partner" : "managed")) && (!x.call || !!contact));
