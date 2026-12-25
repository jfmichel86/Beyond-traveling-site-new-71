// The main guest hands off a grocery list to another family of their group (arrival guide, Meals step).
// POST   /api/arrival/<code>/grocery-family  { name, email, phone, lang }  → { family }   (emails them the link)
// DELETE /api/arrival/<code>/grocery-family  { key }                       (only while they haven't sent a list)
// Each family gets its own code, which opens only the grocery page, never the guide.
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { addGroceryFamily, conciergeReady, getReservation, isValidCode, removeGroceryFamily } from "@/lib/concierge";
import { guideClosed, openFor } from "@/lib/arrival";
import { MAX_GROCERY_FAMILIES, familyView, type GroceryFamily } from "@/lib/groceryList";
import { sendFamilyGroceryEmail } from "@/lib/arrivalReminders";
import { getSession } from "@/lib/conciergeAuth";

export const dynamic = "force-dynamic";

const newCode = () => {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(12), (b) => abc[b % abc.length]).join("");
};

async function read(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const j = await req.json();
    return j && typeof j === "object" ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const body = await read(req);
  if (!body) return NextResponse.json({ ok: false }, { status: 400 });
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = str(body.name, 80);
  const email = str(body.email, 120);
  const phone = str(body.phone, 40);
  const lang = body.lang === "es" ? "es" : "en";
  // The guest's guide always emails the link; the concierge (concierge mode) only when they tick the box
  const notify = body.notify !== false;
  const staff = !!getSession();
  if (!name) return NextResponse.json({ ok: false, error: "name" }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ ok: false, error: "email" }, { status: 400 });

  const family: GroceryFamily = {
    _key: randomBytes(6).toString("hex"),
    code: newCode(),
    name,
    email,
    phone,
    lang,
    addedAt: new Date().toISOString(),
  };

  // Preview: nothing is saved or sent; the link opens the demo grocery page
  if (params.code === "demo") {
    return NextResponse.json({ ok: true, demo: true, family: { ...familyView({ ...family, code: "demo" }, "Villa Brezza", "2026-12-19"), emailed: false } });
  }
  if (!isValidCode(params.code) || !conciergeReady()) return NextResponse.json({ ok: false }, { status: 400 });
  const r = await getReservation(params.code);
  if (!r) return NextResponse.json({ ok: false }, { status: 404 });
  if (guideClosed(r) && openFor(r) !== "all" && !staff) return NextResponse.json({ ok: false, error: "closed" }, { status: 409 });
  if ((r.groceryFamilies || []).length >= MAX_GROCERY_FAMILIES) return NextResponse.json({ ok: false, error: "max" }, { status: 409 });

  await addGroceryFamily(r.id, family);
  let emailed = false;
  if (email && notify) {
    try {
      await sendFamilyGroceryEmail(r, family, false, "huésped");
      emailed = true;
    } catch (err) {
      console.error("Grocery invite email failed:", err);
    }
  }
  return NextResponse.json({ ok: true, family: { ...familyView(family, r.villa, r.checkIn), emailed } });
}

export async function DELETE(req: Request, { params }: { params: { code: string } }) {
  const body = await read(req);
  const key = typeof body?.key === "string" ? body.key : "";
  if (!/^[a-z0-9]{4,24}$/i.test(key)) return NextResponse.json({ ok: false }, { status: 400 });
  if (params.code === "demo") return NextResponse.json({ ok: true, demo: true });
  if (!isValidCode(params.code) || !conciergeReady()) return NextResponse.json({ ok: false }, { status: 400 });
  const r = await getReservation(params.code);
  if (!r) return NextResponse.json({ ok: false }, { status: 404 });
  const f = (r.groceryFamilies || []).find((x) => x._key === key);
  if (!f) return NextResponse.json({ ok: true });
  if (f.sentAt) return NextResponse.json({ ok: false, error: "sent" }, { status: 409 });
  if (guideClosed(r) && !getSession()) return NextResponse.json({ ok: false, error: "closed" }, { status: 409 });
  await removeGroceryFamily(r.id, key);
  return NextResponse.json({ ok: true });
}
