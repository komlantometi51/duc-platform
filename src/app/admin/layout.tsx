import { Cadre, metadonnees } from "@/ecrans/cadre";
export const metadata = metadonnees("admin");
export default function Espace({ children }: { children: React.ReactNode }) { return <Cadre espace="admin">{children}</Cadre>; }
