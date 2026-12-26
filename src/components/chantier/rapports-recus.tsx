import { PhotosPrivees } from "@/components/espace/photos-privees";
import { LienBouton, Vide } from "@/components/ui/base";
import { lignes } from "@/lib/donnees";
import { formaterDate, formaterNombre } from "@/lib/format";
import { supabaseServeur } from "@/lib/supabase/serveur";
export type MateriauEnvoye = { nom: string; unite: string; recu: number; utilise: number; reste: number };
/** Rapports envoyés au client : rapports du soir et rapports de visite, du plus récent au plus ancien. */
export async function RapportsRecus({ projet }: { projet?: string }) {
  const s = await supabaseServeur();
  let soirs = s.from("rapports_client").select("*, projets(nom)").order("jour", { ascending: false }).limit(100), visites = s.from("rapports").select("*, projets(nom)").not("envoye_le", "is", null).order("date_visite", { ascending: false }).limit(100);
  if (projet) { soirs = soirs.eq("projet_id", projet); visites = visites.eq("projet_id", projet); }
  const [a, b] = await Promise.all([soirs, visites]);
  const l = [...lignes(a).map((x) => ({ id: x.id, jour: x.jour, chantier: x.projets?.nom, titre: `Journée du ${formaterDate(x.jour)}`, texte: x.travaux, points: x.points, effectif: x.effectif, materiaux: x.materiaux as unknown as MateriauEnvoye[], photos: x.photos, pdf: `/api/rapports-client/${x.id}/pdf` })),
    ...lignes(b).map((x) => ({ id: x.id, jour: x.date_visite, chantier: x.projets?.nom, titre: `Visite du ${formaterDate(x.date_visite)}`, texte: x.contenu, points: null, effectif: null, materiaux: [] as MateriauEnvoye[], photos: x.photos, pdf: `/api/rapports/${x.id}/pdf` }))].sort((x, y) => y.jour.localeCompare(x.jour));
  if (!l.length) return <Vide>Aucun rapport reçu pour le moment. Vous serez prévenu dès qu&apos;il y en aura un.</Vide>;
  return <ul className="divide-y divide-trait">{l.map((x) => <li key={x.id} className="p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg">{x.titre}</h3>{!projet && <p className="text-ardoise-fonce">{x.chantier}</p>}</div><LienBouton petit variante="secondaire" href={x.pdf} prefetch={false}>PDF</LienBouton></div>
    <p className="mt-3 max-w-prose whitespace-pre-line">{x.texte}</p>{x.points && <p className="mt-3 max-w-prose border-l-4 border-or pl-3 whitespace-pre-line">{x.points}</p>}
    {x.effectif !== null && <p className="mt-3 text-ardoise-fonce">{x.effectif > 1 ? `${x.effectif} personnes présentes` : `${x.effectif} personne présente`}</p>}
    {x.materiaux.length > 0 && <ul className="mt-3 list-disc pl-5">{x.materiaux.map((m) => <li key={m.nom}>{m.nom} : {formaterNombre(m.recu)} {m.unite} reçus, {formaterNombre(m.utilise)} utilisés, reste {formaterNombre(m.reste)}</li>)}</ul>}
    {x.photos.length > 0 && <PhotosPrivees chemins={x.photos} titre={x.titre} />}</li>)}</ul>;
}
