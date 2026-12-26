import Link from "next/link";
import { Effets, RetourHaut } from "@/components/effets/effets";
import { EnTete } from "@/components/public/en-tete";
import { Logo } from "@/components/ui/logo";
import { A_COMPLETER } from "@/lib/format";
import { lireParametres, temoinVisible, tourVisible } from "@/lib/supabase/public";

export default async function Public({ children }: { children: React.ReactNode }) {
  const p = await lireParametres();
  return (
    <div data-public className="relative flex min-h-dvh flex-col">
      <EnTete visite={temoinVisible(p)} tour={tourVisible(p)} />
      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <footer data-halo className="bg-nuit text-white">
        <div className="cadre grid gap-10 py-12 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Logo clair className="h-20 w-auto" />
            <p className="mt-4 max-w-xs text-[#d5dce3]">Génie civil, bureau d&apos;études et immobilier à Lomé, au Togo.</p>
          </div>
          <address className="space-y-1.5 not-italic">
            <h2 className="mb-3 text-lg">Nous joindre</h2>
            <p>{p.adresse || `Adresse : ${A_COMPLETER}`}</p>
            <p>{p.telephone ? <a className="underline underline-offset-4" href={`tel:${p.telephone.replace(/\s/g, "")}`}>{p.telephone}</a> : `Téléphone : ${A_COMPLETER}`}</p>
            <p>{p.email ? <a className="underline underline-offset-4" href={`mailto:${p.email}`}>{p.email}</a> : `E-mail : ${A_COMPLETER}`}</p>
            {p.horaires && <p>{p.horaires}</p>}
          </address>
          <nav aria-label="Informations légales">
            <h2 className="mb-3 text-lg">Informations</h2>
            <ul className="space-y-1.5">
              {[["mentions-legales", "Mentions légales"], ["confidentialite", "Confidentialité"], ["conditions", "Conditions d'utilisation"], ["cookies", "Cookies"], ["remboursement", "Annulation et remboursement"]].map(([h, l]) =>
                <li key={h}><Link href={`/${h}`} className="inline-block py-0.5 underline-offset-4 hover:underline">{l}</Link></li>)}
            </ul>
          </nav>
        </div>
      </footer>
      <RetourHaut />
      <Effets />
    </div>
  );
}
