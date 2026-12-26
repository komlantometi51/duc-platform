import type { Metadata } from "next";
import { Activation } from "@/components/public/activation";
export const metadata: Metadata = { title: "Activer mon compte", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Page() { return <Activation />; }
