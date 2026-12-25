import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
/** Page pleine hauteur pour un message seul (erreur, page introuvable, compte désactivé). */
export function PageMessage({ titre, children, action }: { titre: string; children: ReactNode; action: ReactNode }) {
  return (
    <main id="contenu" className="grid min-h-dvh place-content-center bg-nuit px-6 py-12 text-white">
      <Logo clair className="mb-10 h-24 w-auto" />
      <h1 className="text-3xl sm:text-4xl">{titre}</h1><div className="mt-4 max-w-lg text-lg text-[#d5dce3]">{children}</div><div className="mt-8 flex flex-wrap gap-3">{action}</div>
    </main>
  );
}
