import React from "react";
import { notFound } from "next/navigation";
import ArrivalForm, { MexicanReserveBand, type MenuOptions, type Option } from "./ArrivalForm";
import { DEMO_RESERVATION, isPartnerBooking, needsSetup, LOCKED_STATUSES, blankAnswers, mxToday, toPicks, GUIDE_SECTIONS, type Reservation, type StaySetup } from "@/lib/arrival";
import { conciergeReady, getReservation } from "@/lib/concierge";
import { familyView } from "@/lib/groceryList";
import { getSession } from "@/lib/conciergeAuth";
import { propertyPhoto } from "@/lib/propertyPhoto";
import { MENU_ES, villaDiningCategories } from "@/lib/villaDiningMenu";
import { discoverCategories } from "@/lib/discoverPuntaMita";
import { INFO_ONLY_ACTIVITIES, HIDDEN_ACTIVITIES } from "@/lib/arrival";

// Private, per-reservation page. Never cached, never indexed.
export const dynamic = "force-dynamic";

export const metadata = {
  title: { absolute: "Arrival Guide | Beyond Traveling" },
  description: "Tell us about your group, flights, meals and plans so we can prepare your stay in Punta Mita.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Your Arrival Guide | Beyond Traveling",
    description: "A few short steps so we can prepare everything for your arrival in Punta Mita.",
    images: [{ url: "/arrival/og-arrival.jpg", width: 1200, height: 630 }],
  },
};

const dishes = (catSlug: string, subSlugs?: string[]): Option[] => {
  const cat = villaDiningCategories.find((c) => c.slug === catSlug);
  if (!cat) return [];
  return cat.subcategories
    .filter((s) => !subSlugs || subSlugs.includes(s.slug))
    .flatMap((s) =>
      s.dishes.map((d) => ({
        value: d.title,
        label: d.title,
        labelEs: MENU_ES[d.title]?.t,
        group: s.title,
        groupEs: MENU_ES[s.title]?.t,
        img: d.images?.[0],
        desc: d.description,
        descEs: MENU_ES[d.title]?.d,
        // Lunch / dinner: up to 2 of each course (children's dishes count as main dishes)
        course: (catSlug === "desserts"
          ? "dessert"
          : catSlug === "childrens-favorites"
            ? "kids"
            : s.slug === "starters-sides"
              ? "starter"
              : s.slug === "salads"
                ? "salad"
                : "main") as Option["course"],
      }))
    );
};

/** Activities with their own photo in /public/discover-punta-mita/activities/<slug>.jpg */
const ACTIVITY_PHOTOS = new Set<string>([
  "private-yacht-sailing-marietas-days",
  "surf-experiences",
  "underwater-exploration",
  "foil-paddle-kayak-experiences",
  "fishing-spearfishing-experiences",
  "marine-wildlife-conservation-experiences",
  "in-villa-spa-wellness",
  "temazcal-ritual-wellness",
  "private-beach-setups-sunset-experiences",
  "punta-mita-golf-experiences",
  "racket-sports",
  "private-fitness-recovery",
  "higuera-blanca-adventure-experiences",
  "monkey-mountain-guided-nature-hikes",
  "horseback-polo-equestrian-experiences",
  "private-chef-in-villa-dining",
  "agave-mixology-cigar-farm-to-table-experiences",
  "private-villa-parties-entertainment",
  "poker-casino-experiences",
  "las-caletas-day-evening-excursion",
  "private-aviation-scenic-flights",
  "luxury-celebrations-proposals",
]);

function menuOptions(): MenuOptions {
  const kids = dishes("childrens-favorites");
  const seen = new Set<string>();
  const unique = (list: Option[]) => list.filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)));
  const lunch = unique([...dishes("lunch"), ...kids, ...dishes("desserts")]);
  seen.clear();
  const dinner = unique([...dishes("private-dinner-at-home"), ...kids, ...dishes("desserts")]);
  return {
    savory: dishes("breakfast", ["savory-breakfast-options"]),
    sweet: dishes("breakfast", ["sweet-breakfast-options"]),
    lunch,
    dinner,
    discover: discoverCategories
      .map((c) => ({
        slug: c.slug,
        title: c.title,
        image: c.image,
        activities: c.activities
          .filter((act) => !INFO_ONLY_ACTIVITIES.has(act.slug) && !HIDDEN_ACTIVITIES.has(act.slug))
          .map((act) => ({
            slug: act.slug,
            title: act.title,
            image: ACTIVITY_PHOTOS.has(act.slug) ? `/discover-punta-mita/activities/${act.slug}.jpg` : act.image,
            desc: act.description,
            options: act.experienceOptions.map((o) => o.title),
          })),
      }))
      .filter((c) => c.activities.length > 0),
    onYourOwn: discoverCategories.flatMap((c) =>
      c.activities
        .filter((act) => INFO_ONLY_ACTIVITIES.has(act.slug))
        .map((act) => ({ title: act.title, href: `/discover-punta-mita/${c.slug}/${act.slug}` }))
    ),
  };
}

/** Local preview only (no Sanity key): /arrival/demo?setup={…} shows the sample guide with a concierge setup. */
function previewSetup(raw: string | string[] | undefined): Partial<StaySetup> | null {
  if (conciergeReady() || typeof raw !== "string") return null;
  try {
    const s = JSON.parse(raw) as Partial<StaySetup>;
    return s && typeof s === "object" ? { ...s, configured: true } : null;
  } catch {
    return null;
  }
}

export default async function ArrivalPage({ params, searchParams }: { params: { code: string }; searchParams?: Record<string, string | string[] | undefined> }) {
  let reservation: Reservation | null = null;
  const preview = params.code === "demo" ? previewSetup(searchParams?.setup) : null;
  if (preview) {
    // Its own code, so answers saved on this device for one setup don't mix with another
    const tag = Array.from(JSON.stringify(preview)).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
    reservation = { ...DEMO_RESERVATION, code: `demo${tag}`, setup: preview };
  } else if (params.code === "demo") reservation = DEMO_RESERVATION;
  else if (conciergeReady()) reservation = await getReservation(params.code).catch(() => null);
  if (!reservation) notFound();

  // Demo preview of a closed guide opened by the concierge: /arrival/demo?open=group,meals (never saves)
  if (params.code === "demo" && typeof searchParams?.open === "string") {
    const sections = GUIDE_SECTIONS.map((x) => x.key).filter((k) => String(searchParams.open).split(",").includes(k));
    const base = blankAnswers(reservation);
    const savory = villaDiningCategories.find((c) => c.slug === "breakfast")?.subcategories.find((x) => x.slug === "savory-breakfast-options")?.dishes.slice(4, 6) || [];
    reservation = {
      ...reservation,
      code: "demo",
      submittedAt: "2026-12-01T12:00:00Z",
      guideOpen: { sections, until: mxToday(), at: "2026-12-02T12:00:00Z" },
      answers: {
        ...base,
        main: { name: "Alex Johnson", email: "alex@example.com", phone: "+1 512 555 0148", address: "1200 Lake Austin Blvd, Austin, TX" },
        people: ["Alex Johnson", "Linda Johnson", "Mark Johnson", "Susan Johnson"].map((name, i) => ({ name, age: String(45 + i) })),
        transport: "no", ownMode: "car", ownArrival: { ...base.ownArrival, time: "4:00 pm" }, ownDeparture: { ...base.ownDeparture, time: "10:00 am" },
        grocery: "no", juice: ["orange"],
        meals: base.meals.map((m, i) => (i > 0 && i < 3 ? { ...m, breakfast: { ...m.breakfast, savory: toPicks(savory.map((d) => ({ dish: d.title, adults: 2, children: 0 }))) } } : m)),
        confirmName: "Alex Johnson", confirmed: true,
      },
    };
  }

  // Mexican Reserve bookings: closed until the concierge chooses what the rental includes,
  // so the guest never sees meals or golf carts that their villa doesn't offer.
  // Services the concierge already requested or confirmed can't be changed from the guide.
  // Only their keys go to the guest's browser (never the concierge's notes or costs).
  const svc = (reservation as Reservation & { services?: { key: string; status: string; source?: string; guestRemoved?: boolean }[] }).services || [];
  const locked = svc
    .filter((x) => x.source !== "manual" && !x.guestRemoved && LOCKED_STATUSES.includes(x.status))
    .map((x) => ({ key: x.key, confirmed: x.status === "confirmed" }));
  // Demo preview of locked services: /arrival/demo?sample=large&locked=1
  if (params.code === "demo" && searchParams?.locked === "1")
    locked.push({ key: "arr-a1", confirmed: true }, { key: "dep-d2", confirmed: false }, { key: "cart-g1", confirmed: true }, { key: "cel-c1", confirmed: true }, { key: "act-t0", confirmed: false }, { key: "act-r1", confirmed: true });
  // Concierge mode: a signed-in member of the team who opened the guide from the panel (?concierge=1)
  const staff = searchParams?.concierge === "1" ? getSession() : null;
  const concierge = staff ? { email: staff.email, panel: `/concierge/${encodeURIComponent(reservation.id)}` } : null;
  const { services: _omit, groceryFamilies: fams, ...guestView } = reservation as Reservation & { services?: unknown };
  void _omit;
  if (guestView.guideOpen) guestView.guideOpen = { ...guestView.guideOpen, by: undefined }; // not the team's email
  // Other families sending their own grocery list: names, contact and link only (never their list)
  const families = (fams || []).map((f) => familyView(f, reservation!.villa, reservation!.checkIn));

  if (needsSetup(reservation))
    return (
      <div translate="no" className="min-h-screen bg-bt-cream/40">
        <div className="mr-villa mx-auto max-w-[620px] px-5 pb-14 pt-16 text-center">
          <MexicanReserveBand es={false} />
          <p className="text-[11px] uppercase tracking-[0.2em] text-bt-gold-text">Arrival guide · Guía de llegada</p>
          <h1 className="mt-3 font-serif text-[34px] font-light leading-tight text-bt-navy">{reservation.villa}</h1>
          <p className="mt-6 text-[15px] leading-relaxed text-bt-charcoal">
            Your concierge is preparing your arrival guide with everything your villa includes. You&apos;ll be able to open it here very soon.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-bt-charcoal">
            Tu concierge está preparando tu guía de llegada con todo lo que incluye tu villa. Muy pronto podrás abrirla aquí.
          </p>
        </div>
      </div>
    );

  return (
    <div translate="no" className="min-h-screen bg-bt-cream/40">
      <ArrivalForm
        reservation={guestView}
        menus={menuOptions()}
        partner={isPartnerBooking(reservation.id) || !!preview}
        photo={await propertyPhoto(reservation.villa)}
        locked={locked}
        families={families}
        concierge={concierge}
      />
    </div>
  );
}
