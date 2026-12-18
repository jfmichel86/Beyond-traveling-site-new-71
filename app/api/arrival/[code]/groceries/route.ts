// Saves the grocery list a guest sends from /groceries?code=… on their reservation,
// and lets concierge@ know by email.
// POST /api/arrival/<code>/groceries  { list }
import { NextResponse } from "next/server";
import { getReservation, getReservationById, getReservationByGroceryCode, isValidCode, saveFamilyGroceryList, saveGroceryList, sendViaSheet } from "@/lib/concierge";
import { cleanGroceryList, groceryTextEs } from "@/lib/groceryList";
import { GROCERY_EMAIL } from "@/lib/groceries";
import { renderGroceryReceivedEmail, grocerySubject } from "@/lib/arrivalEmail";
import { fmtDate } from "@/lib/arrival";
import { getSession } from "@/lib/conciergeAuth";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const code = params.code;
  if (code !== "demo" && !isValidCode(code)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });

  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ ok: false, error: "too-large" }, { status: 413 });
  let list;
  try {
    list = cleanGroceryList((JSON.parse(raw) as { list?: unknown }).list);
  } catch {
    list = null;
  }
  if (!list) return NextResponse.json({ ok: false, error: "empty" }, { status: 400 });

  // The demo link never saves anything
  if (code === "demo") return NextResponse.json({ ok: true, demo: true });

  try {
    // The main guest's code, or the code of another family in the group (their own list, same bill)
    const main = await getReservation(code);
    const fam = main ? null : await getReservationByGroceryCode(code);
    const r = main || fam?.reservation;
    if (!r) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    const family = fam?.family;
    let again: boolean;
    if (family) {
      again = !!family.sentAt;
      await saveFamilyGroceryList(r.id, family._key, list);
    } else {
      again = !!(await getReservationById(r.id))?.grocery;
      await saveGroceryList(r.id, list);
    }

    // Heads-up to the concierge (doesn't block the guest if email fails).
    // Not when the concierge sent the list themselves (signed in to the panel).
    if (!getSession()) try {
      const mainName = r.answers?.main?.name || r.guestName;
      const guest = family ? `${family.name} (otra familia del grupo de ${mainName})` : mainName;
      const { html, text } = renderGroceryReceivedEmail({
        guestName: guest,
        villa: r.villa,
        dates: `${fmtDate(r.checkIn, true)} → ${fmtDate(r.checkOut, true, true)}`,
        updated: again,
        party: list.party,
        allergies: list.allergies,
        listText: groceryTextEs(list),
        count: list.items.length,
        panelLink: `https://www.beyondtravelingmx.com/concierge/${encodeURIComponent(r.id)}/despensa`,
      });
      await sendViaSheet({
        email: GROCERY_EMAIL,
        subject: `${again ? "Lista de despensa actualizada" : "Lista de despensa recibida"} - ${grocerySubject(guest, r.villa, r.checkIn, r.checkOut)}`,
        html,
        text,
        bookingId: r.id.startsWith("booking-") ? r.id.slice(8) : "",
        thread: "internal",
        guestEmail: r.email || r.answers?.main?.email || "",
      });
    } catch (err) {
      console.error("Grocery heads-up email failed:", err);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
