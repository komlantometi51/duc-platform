"use client";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState, type ComponentProps } from "react";
import { dansEspace } from "@/lib/espaces";
const PRIVE = /^\/(admin|equipe|client|location|espace)(\/|\?|$)/;
/**
 * Lien qui reste dans l'espace où l'on se trouve : « /espace/messages » devient « /client/messages » chez un client.
 * Dans un espace privé, une page est préparée quand la personne vise le lien (souris, doigt ou clavier), et non dès que le lien est visible :
 * une liste de quarante lignes demandait sinon quarante pages au serveur pour rien.
 */
export default function Link({ href, prefetch, onPointerEnter, onTouchStart, onFocus, ...r }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  const [vise, setVise] = useState(false), vers = dansEspace(href, usePathname());
  return <NextLink href={vers} prefetch={prefetch ?? (PRIVE.test(vers) && !vise ? false : null)} {...r}
    onPointerEnter={(e) => { setVise(true); onPointerEnter?.(e); }} onTouchStart={(e) => { setVise(true); onTouchStart?.(e); }} onFocus={(e) => { setVise(true); onFocus?.(e); }} />;
}
export function useAller() {
  const routeur = useRouter(), chemin = usePathname();
  return useCallback((vers: string) => routeur.push(dansEspace(vers, chemin)), [routeur, chemin]);
}
