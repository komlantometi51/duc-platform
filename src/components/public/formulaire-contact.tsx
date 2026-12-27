"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Formulaire } from "@/components/ui/formulaire";
import { traduire } from "@/lib/erreurs";
import { RESSOURCES, erreursParChamp } from "@/lib/ressources";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

/** Le sujet vient de l'adresse. Il est lu dans le navigateur : la page reste la même pour tout le monde. */
export const ContactAvecSujet = () => <FormulaireContact sujet={useSearchParams().get("sujet")?.slice(0, 150)} />;
export function FormulaireContact({ sujet }: { sujet?: string }) {
  const [envoye, setEnvoye] = useState(false);
  if (envoye) return <p role="status" className="border-l-4 border-succes bg-white p-5 text-lg">Votre message est arrivé. Nous vous répondrons à l&apos;adresse indiquée.</p>;
  return (
    <Formulaire bouton="Envoyer le message" apres={() => setEnvoye(true)}
      champs={[
        { nom: "nom", label: "Nom et prénom", type: "texte", requis: true, max: 120, auto: "name" }, { nom: "email", label: "E-mail", type: "email", requis: true, auto: "email" },
        { nom: "telephone", label: "Téléphone", type: "tel", auto: "tel" }, { nom: "sujet", label: "Sujet", type: "texte", requis: true, max: 150, defaut: sujet },
        { nom: "message", label: "Message", type: "zone", requis: true, max: 4000, lignes: 6 },
      ]}
      envoyer={async (d) => {
        // Envoi direct du navigateur à la base : la limite de 5 messages par heure s'applique à chaque visiteur.
        const v = RESSOURCES.contact.safeParse(Object.fromEntries(d));
        if (!v.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(v.error) };
        const { error } = await supabaseNavigateur().from("contacts").insert(v.data);
        return error ? { ok: false, message: traduire(error) } : { ok: true, message: "Message envoyé." };
      }} />
  );
}
