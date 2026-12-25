import { PageMessage } from "@/components/page-message";
import { LienBouton } from "@/components/ui/base";
export const metadata = { title: "Page introuvable" };
export default function Introuvable() {
  return <PageMessage titre="Cette page n'existe pas" action={<><LienBouton variante="or" href="/">Aller à l&apos;accueil</LienBouton><LienBouton variante="surSombre" href="/espace">Mon espace</LienBouton></>}><p>L&apos;adresse est peut-être incomplète, ou l&apos;élément a été retiré.</p></PageMessage>;
}
