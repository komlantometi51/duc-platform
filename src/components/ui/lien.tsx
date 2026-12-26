"use client";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, type ComponentProps } from "react";
import { dansEspace } from "@/lib/espaces";
/** Lien qui reste dans l'espace où l'on se trouve : « /espace/messages » devient « /client/messages » chez un client. */
export default function Link({ href, ...r }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={dansEspace(href, usePathname())} {...r} />;
}
export function useAller() {
  const routeur = useRouter(), chemin = usePathname();
  return useCallback((vers: string) => routeur.push(dansEspace(vers, chemin)), [routeur, chemin]);
}
