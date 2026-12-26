import type { Metadata } from "next";
import { FormulaireContact } from "@/components/public/formulaire-contact";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { Fiche } from "@/components/ui/base";
import { A_COMPLETER } from "@/lib/format";
import { lireParametres } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Contact", description: "Écrivez à DUC Ingénierie pour un projet de construction, une étude ou un bien immobilier à Lomé.", alternates: { canonical: "/contact" } };
export default async function Contact({ searchParams }: { searchParams: Promise<{ sujet?: string }> }) {
  const [p, { sujet }] = await Promise.all([lireParametres(), searchParams]);
  const whatsapp = p.whatsapp?.replace(/\D/g, "");
  return (
    <div className="cadre grid gap-10 py-12 lg:grid-cols-[1.3fr_1fr] lg:gap-16 lg:py-16">
      <div><h1 className="text-4xl sm:text-5xl">Contact</h1><p className="mt-4 mb-8 max-w-prose text-lg text-ardoise-fonce">Décrivez votre projet ou posez votre question.</p><FormulaireContact sujet={typeof sujet === "string" ? sujet.slice(0, 150) : undefined} /></div>
      <aside className="space-y-6 self-start border-t-4 border-or bg-white p-6">
        <Fiche className="sm:grid-cols-1!" lignes={[
          ["Adresse", p.adresse || A_COMPLETER],
          ["Téléphone", p.telephone ? <a className="underline underline-offset-4" href={`tel:${p.telephone.replace(/\s/g, "")}`}>{p.telephone}</a> : A_COMPLETER],
          ["WhatsApp", whatsapp ? <a className="underline underline-offset-4" href={`https://wa.me/${whatsapp}`} rel="noopener">{p.whatsapp}</a> : A_COMPLETER],
          ["E-mail", p.email ? <a className="underline underline-offset-4" href={`mailto:${p.email}`}>{p.email}</a> : A_COMPLETER],
          ["Horaires", p.horaires || A_COMPLETER],
        ]} />
        {p.latitude != null && p.longitude != null && <CarteLieux className="h-64" label="Emplacement de nos bureaux" points={[{ id: "duc", latitude: p.latitude, longitude: p.longitude, titre: "DUC Ingénierie" }]} />}
      </aside>
    </div>
  );
}
