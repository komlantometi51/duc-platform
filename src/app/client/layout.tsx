import { Cadre, metadonnees } from "@/ecrans/cadre";
export const metadata = metadonnees("client");
export default function Espace({ children }: { children: React.ReactNode }) { return <Cadre espace="client">{children}</Cadre>; }
