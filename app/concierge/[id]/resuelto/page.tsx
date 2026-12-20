import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Old links from the daily summary: the pending emails are now managed item by item in the panel. */
export default function ResolvePage({ params }: { params: { id: string } }) {
  redirect(`/concierge/${params.id}#pendientes`);
}
