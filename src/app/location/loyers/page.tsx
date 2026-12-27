import type { Metadata } from "next";
import Ecran from "@/ecrans/paiements";
import type { Recherche } from "@/lib/donnees";
import { pourEspace } from "@/lib/session";
export const metadata: Metadata = { title: "Mes loyers" };
const Loyers = (p: Recherche) => Ecran({ ...p, location: true });
export default pourEspace("location", Loyers);
