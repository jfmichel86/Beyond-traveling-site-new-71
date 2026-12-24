// Concierge panel: save the work on one reservation (services, notes, VAT).
// PUT /api/concierge/reservations/<id>  { services, generalNotes, addVat }
import { NextResponse } from "next/server";
import { getSession } from "@/lib/conciergeAuth";
import { conciergeReady, getReservationById, saveConciergeData } from "@/lib/concierge";
import { STATUS_ORDER, sortServices, type ConciergeService } from "@/lib/conciergeServices";
import { parseTime } from "@/lib/arrival";

export const dynamic = "force-dynamic";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

const cartOf = (v: unknown): ConciergeService["cart"] | null => {
  if (!v || typeof v !== "object") return null;
  const c = v as Record<string, unknown>;
  const date = (x: unknown) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
  return (c.size === "4" || c.size === "6") && date(c.from) && date(c.to) ? { size: c.size, from: c.from as string, to: c.to as string } : null;
};

function clean(list: unknown): ConciergeService[] | null {
  if (!Array.isArray(list) || list.length > 200) return null;
  const out: ConciergeService[] = [];
  for (const x of list as Record<string, unknown>[]) {
    if (!x || typeof x !== "object") return null;
    const key = str(x.key, 80);
    const _key = str(x._key, 40);
    if (!key || !/^[A-Za-z0-9_-]+$/.test(_key)) return null;
    const status = STATUS_ORDER.includes(x.status as never) ? (x.status as ConciergeService["status"]) : "pending";
    const cost = typeof x.cost === "number" && Number.isFinite(x.cost) && x.cost >= 0 && x.cost < 1e9 ? Math.round(x.cost * 100) / 100 : null;
    out.push({
      _key,
      key,
      source: x.source === "manual" ? "manual" : "guide",
      name: str(x.name, 200),
      detail: str(x.detail, 600),
      when: str(x.when, 200),
      sortDate: /^\d{4}-\d{2}-\d{2}$/.test(str(x.sortDate, 10)) ? str(x.sortDate, 10) : "",
      status,
      cost,
      notes: str(x.notes, 1000),
      charge: x.charge !== false,
      ...(x.guestRemoved ? { guestRemoved: true } : {}),
      ...(["requested", "accepted", "paid"].includes(x.depositStatus as string)
        ? {
            depositStatus: x.depositStatus as "requested" | "accepted" | "paid",
            ...(typeof x.depositAmount === "number" && x.depositAmount >= 0 && x.depositAmount < 1e9 ? { depositAmount: Math.round(x.depositAmount * 100) / 100 } : {}),
            ...(str(x.depositRequestedAt, 40) ? { depositRequestedAt: str(x.depositRequestedAt, 40) } : {}),
            ...(str(x.depositAcceptedAt, 40) ? { depositAcceptedAt: str(x.depositAcceptedAt, 40) } : {}),
            ...(str(x.depositPaidAt, 40) ? { depositPaidAt: str(x.depositPaidAt, 40) } : {}),
          }
        : {}),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(str(x.guestChangedAt, 10)) ? { guestChangedAt: str(x.guestChangedAt, 10), guestChangeKind: x.guestChangeKind === "added" ? ("added" as const) : ("changed" as const) } : {}),
      // Day and time it was booked for
      ...(/^\d{4}-\d{2}-\d{2}$/.test(str(x.setDate, 10))
        ? { setDate: str(x.setDate, 10), setTime: parseTime(str(x.setTime, 10)) === null ? "" : str(x.setTime, 10), guestWhen: str(x.guestWhen, 200), guestWhenEn: str(x.guestWhenEn, 200), guestSortDate: str(x.guestSortDate, 10) }
        : {}),
      ...(cartOf(x.cart) ? { cart: cartOf(x.cart)! } : {}),
      ...(typeof x.nameEn === "string" ? { nameEn: str(x.nameEn, 200), detailEn: str(x.detailEn, 600), whenEn: str(x.whenEn, 200) } : {}),
    });
  }
  return sortServices(out);
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  if (!getSession()) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: true, demo: true });
  const raw = await req.text();
  if (raw.length > 300_000) return NextResponse.json({ ok: false }, { status: 413 });
  let body: { services?: unknown; generalNotes?: unknown; addVat?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const services = clean(body.services);
  if (!services) return NextResponse.json({ ok: false, error: "bad-data" }, { status: 400 });
  try {
    const current = await getReservationById(params.id);
    if (!current) return NextResponse.json({ ok: false }, { status: 404 });
    // Deposits move on the server too (the guest accepts on their page; "requested"/"paid" come from
    // the deposit buttons): a panel left open with older data never takes them back.
    const RANK = { requested: 1, accepted: 2, paid: 3 } as const;
    const merged = services.map((x) => {
      const cur = current.services.find((c) => c._key === x._key);
      if (!cur?.depositStatus || (x.depositStatus && RANK[x.depositStatus] >= RANK[cur.depositStatus])) return x;
      const { depositStatus, depositAmount, depositRequestedAt, depositAcceptedAt, depositPaidAt } = cur;
      return { ...x, depositStatus, depositAmount, depositRequestedAt, depositAcceptedAt, depositPaidAt };
    });
    await saveConciergeData(params.id, { services: merged, generalNotes: str(body.generalNotes, 5000), addVat: body.addVat !== false });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "save-failed" }, { status: 500 });
  }
}
