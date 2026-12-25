import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { supabasePublic } from "@/lib/supabase/public";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const s = supabasePublic();
  const [biens, realisations] = await Promise.all([s.from("biens").select("id, created_at").eq("publie", true), s.from("realisations").select("id, created_at").eq("publie", true)]);
  return [
    ...["", "/services", "/realisations", "/immobilier", "/contact", "/mentions-legales", "/confidentialite", "/conditions", "/cookies", "/remboursement"].map((p) => ({ url: SITE_URL + p })),
    ...(biens.data ?? []).map((b) => ({ url: `${SITE_URL}/immobilier/${b.id}`, lastModified: b.created_at })),
    ...(realisations.data ?? []).map((r) => ({ url: `${SITE_URL}/realisations/${r.id}`, lastModified: r.created_at })),
  ];
}
