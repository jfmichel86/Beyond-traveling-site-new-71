import React from "react";
import { notFound } from "next/navigation";
import ArrivalForm, { type MenuOptions, type Option } from "./ArrivalForm";
import { DEMO_RESERVATION, type Reservation } from "@/lib/arrival";
import { conciergeReady, getReservation } from "@/lib/concierge";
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
    images: [{ url: "/groceries/groceries-preview.jpg", width: 1200, height: 630 }],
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

export default async function ArrivalPage({ params }: { params: { code: string } }) {
  let reservation: Reservation | null = null;
  if (params.code === "demo") reservation = DEMO_RESERVATION;
  else if (conciergeReady()) reservation = await getReservation(params.code).catch(() => null);
  if (!reservation) notFound();

  return (
    <div translate="no" className="min-h-screen bg-bt-cream/40">
      <ArrivalForm reservation={reservation} menus={menuOptions()} />
    </div>
  );
}
