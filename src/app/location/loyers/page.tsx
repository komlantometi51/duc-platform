import type { Metadata } from "next";
import Ecran from "@/ecrans/paiements";
import { pourEspace } from "@/lib/session";
export const metadata: Metadata = { title: "Mes loyers" };
const Loyers = () => Ecran({ location: true });
export default pourEspace("location", Loyers);
