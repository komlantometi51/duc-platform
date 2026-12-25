import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
export const metadata = { robots: { index: false } };
export default function Compte({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <main id="contenu" className="flex flex-col px-5 py-8 sm:px-12"><Link href="/" aria-label="DUC Ingénierie, accueil" className="self-start"><Logo className="h-16 w-auto" /></Link><div className="m-auto w-full max-w-md py-10">{children}</div></main>
      <div className="hidden items-end bg-nuit px-10 pt-16 lg:flex"><div className="toit relative h-full w-full"><Image src="/images/chantier.webp" alt="" fill sizes="50vw" className="object-cover object-[60%_50%]" /></div></div>
    </div>
  );
}
