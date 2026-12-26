"use client";
import { useCallback, useEffect, useState } from "react";
import { useAvis } from "@/components/ui/avis";
import { Bouton, LienBouton } from "@/components/ui/base";
import { traduireAuth } from "@/lib/erreurs";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
type Facteur = { id: string; nom: string };
/** Téléphones reliés à la double authentification. Il en reste toujours au moins un pour l'administrateur. */
export function Telephones({ obligatoire }: { obligatoire: boolean }) {
  const [l, setL] = useState<Facteur[] | null>(null), avis = useAvis();
  const lire = useCallback(async () => { const { data } = await supabaseNavigateur().auth.mfa.listFactors(); return (data?.totp ?? []).map((f) => ({ id: f.id, nom: f.friendly_name || "Téléphone" })); }, []);
  useEffect(() => { let actif = true; void lire().then((x) => { if (actif) setL(x); }); return () => { actif = false; }; }, [lire]);
  if (!l) return <p role="status">Chargement</p>;
  const retirer = async (f: Facteur) => { if (!confirm(`Retirer « ${f.nom} » ?`)) return; const { error } = await supabaseNavigateur().auth.mfa.unenroll({ factorId: f.id }); if (error) avis(traduireAuth(error), true); else { avis("Téléphone retiré."); setL(await lire()); } };
  return <div className="space-y-4">{l.length ? <ul className="divide-y divide-trait border-y border-trait">{l.map((f) => <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-2"><span>{f.nom}</span>{(!obligatoire || l.length > 1) && <Bouton petit variante="discret" onClick={() => void retirer(f)}>Retirer</Bouton>}</li>)}</ul> : <p>Aucun téléphone relié. Votre mot de passe suffit pour vous connecter.</p>}
    {obligatoire && l.length === 1 && <p className="border-l-4 border-or bg-ivoire px-4 py-3">Reliez un deuxième téléphone. Si vous perdez le premier, vous pourrez encore vous connecter.</p>}
    <LienBouton variante="secondaire" prefetch={false} href={`/double-authentification?suite=/espace/profil${l.length ? "&ajouter=1" : ""}`}>{l.length ? "Relier un autre téléphone" : "Activer la double authentification"}</LienBouton></div>;
}
