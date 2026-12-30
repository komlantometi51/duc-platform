import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { lireParametres, supabasePublic, temoinVisible, tourVisible } from "@/lib/supabase/public";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const s = supabasePublic();
  const [p, biens, realisations] = await Promise.all([lireParametres(), s.from("biens").select("id, created_at").eq("publie", true), s.from("realisations").select("id, created_at").eq("publie", true)]);
  return [
    ...["", "/services", "/realisations", "/immobilier", ...(temoinVisible(p) ? ["/visite-virtuelle", "/visite-virtuelle/maison"] : []), ...(tourVisible(p) ? ["/tour"] : []), "/contact", "/mentions-legales", "/confidentialite", "/conditions", "/cookies", "/remboursement"].map((c) => ({ url: SITE_URL + c })),
    ...(biens.data ?? []).map((b) => ({ url: `${SITE_URL}/immobilier/${b.id}`, lastModified: b.created_at })),
    ...(realisations.data ?? []).map((r) => ({ url: `${SITE_URL}/realisations/${r.id}`, lastModified: r.created_at })),
  ];
}
