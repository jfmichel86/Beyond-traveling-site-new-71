// Daily (vercel.json → crons): reminds guests who haven't sent their arrival guide,
// guests who sent it but left the menu or activities for later,
// and guests who asked for groceries but haven't sent their grocery list.
// Vercel calls it with "Authorization: Bearer <CRON_SECRET>".
import { NextResponse } from "next/server";
import { conciergeReady, listReservations } from "@/lib/concierge";
import { dueReminder, sendReminder, groceryReminderDue, sendGroceryReminder, pendingReminderDue, sendPendingReminder, familyRemindersDue, sendFamilyGroceryEmail } from "@/lib/arrivalReminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  if (!conciergeReady()) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });

  const sent: string[] = [];
  const failed: string[] = [];
  const list = await listReservations();
  for (const r of list) {
    const due = dueReminder(r);
    if (!due) continue;
    try {
      await sendReminder(r, due.kind, due.tag, "automático");
      sent.push(`${r.id} (${due.tag})`);
    } catch (err) {
      console.error(err);
      failed.push(r.id);
    }
    if (sent.length + failed.length >= 40) break;
  }

  // Guides sent with the menu or activities left for later
  for (const r of list) {
    if (sent.length + failed.length >= 50) break;
    const tag = pendingReminderDue(r);
    if (!tag) continue;
    try {
      await sendPendingReminder(r, tag, "automático");
      sent.push(`${r.id} (${tag})`);
    } catch (err) {
      console.error(err);
      failed.push(`${r.id} (${tag})`);
    }
  }

  // Grocery lists still missing (daily, from 10 days before arrival)
  for (const r of list) {
    if (sent.length + failed.length >= 60) break;
    if (!groceryReminderDue(r)) continue;
    try {
      await sendGroceryReminder(r, "automático");
      sent.push(`${r.id} (grocery)`);
    } catch (err) {
      console.error(err);
      failed.push(`${r.id} (grocery)`);
    }
  }
  // Other families of the group whose grocery list is still missing
  for (const r of list) {
    if (sent.length + failed.length >= 70) break;
    for (const f of familyRemindersDue(r)) {
      try {
        await sendFamilyGroceryEmail(r, f, true, "automático");
        sent.push(`${r.id} (grocery ${f.name})`);
      } catch (err) {
        console.error(err);
        failed.push(`${r.id} (grocery ${f.name})`);
      }
    }
  }
  return NextResponse.json({ ok: true, sent, failed });
}
