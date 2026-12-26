import { Cadre, metadonnees } from "@/ecrans/cadre";
export const metadata = metadonnees("equipe");
export default function Espace({ children }: { children: React.ReactNode }) { return <Cadre espace="equipe">{children}</Cadre>; }
