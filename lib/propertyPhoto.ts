// The main (hero) photo of the property a guest rented, from Sanity, for the arrival guide's first page.
// Matches the booking's villa name ("Casa Koko - La Punta 15", "Villa Llamas - PFGV1") to a property title,
// the same way the guest emails do. Returns null when no property matches (the guide shows no photo).
import { sanityFetch } from "@/lib/sanity";

type Prop = { title: string; img?: string | null };

const norm = (s: string) =>
  String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export async function propertyPhoto(villa: string): Promise<string | null> {
  if (!villa) return null;
  try {
    const list = await sanityFetch<Prop[]>(
      `*[_type == "property" && defined(slug.current)]{ title, "img": coalesce(heroImage, gallery[0]).asset->url }`
    );
    const props = (list || []).filter((p) => p.img && norm(p.title));
    // The whole name first, then each part ("Casa Koko", "La Punta 15")
    const names = [villa, ...villa.split(/\s+-\s+/)].map(norm).filter((n) => n.length > 2);
    for (const n of names) {
      const hit = props.find((p) => norm(p.title) === n);
      if (hit) return hit.img || null;
    }
    for (const n of names) {
      const hit = props.find((p) => {
        const t = norm(p.title);
        return t.length > 3 && (t.includes(n) || n.includes(t));
      });
      if (hit) return hit.img || null;
    }
    return null;
  } catch {
    return null;
  }
}
