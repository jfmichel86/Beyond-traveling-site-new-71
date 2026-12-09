// Spanish twin of the arrival form — same page, /es URL.
import Page from "@/app/arrival/[code]/page";

export default Page;
export const dynamic = "force-dynamic";
export const metadata = {
  title: { absolute: "Guía de Llegada | Beyond Traveling" },
  description: "Cuéntanos sobre tu grupo, vuelos, comidas y planes para preparar tu estancia en Punta Mita.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Tu Guía de Llegada | Beyond Traveling",
    description: "Unos pasos rápidos para preparar todo para tu llegada a Punta Mita.",
    images: [{ url: "/arrival/og-arrival.jpg", width: 1200, height: 630 }],
    locale: "es_MX",
  },
};
