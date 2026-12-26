import type { Metadata } from "next";
import Ecran from "@/ecrans/mon-immobilier";
import { pourEspace } from "@/lib/session";
export const metadata: Metadata = { title: "Mon logement et mon bail" };
const Bail = () => Ecran({ location: true });
export default pourEspace("location", Bail);
