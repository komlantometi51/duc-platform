import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DUC Ingénierie", short_name: "DUC", lang: "fr", start_url: "/espace", scope: "/", display: "standalone", background_color: "#0F172A", theme_color: "#0F172A",
    description: "Suivi de chantier, biens immobiliers, documents et paiements.",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" }, { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-masquable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
