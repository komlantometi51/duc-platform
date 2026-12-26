import { Cadre, metadonnees } from "@/ecrans/cadre";
export const metadata = metadonnees("location");
export default function Espace({ children }: { children: React.ReactNode }) { return <Cadre espace="location">{children}</Cadre>; }
