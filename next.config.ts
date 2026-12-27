import type { NextConfig } from "next";
import { SOURCE_PUBLIQUE } from "./src/lib/protection";
import { politique } from "./src/lib/securite";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const enLocal = supabase?.hostname === "127.0.0.1" || supabase?.hostname === "localhost";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/**": ["./src/assets/polices/*.ttf", "./node_modules/pdfkit/js/data/**"],
  },
  images: {
    remotePatterns: supabase
      ? [{ protocol: supabase.protocol.replace(":", "") as "http" | "https", hostname: supabase.hostname, port: supabase.port, pathname: "/storage/v1/object/public/vitrine/**" }]
      : [],
    dangerouslyAllowLocalIP: enLocal,
    // Peu de tailles et une longue conservation : chaque image n'est préparée qu'une fois. Une photo changée porte un autre nom.
    deviceSizes: [480, 750, 1080, 1600, 2048], imageSizes: [96, 256, 384], minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      { source: SOURCE_PUBLIQUE, headers: [{ key: "Content-Security-Policy", value: politique() }] },
      // Recherche de biens : la page dépend des critères, le réseau de Vercel la garde une minute par recherche.
      { source: "/immobilier", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=60, stale-while-revalidate=60" }] },
      // Images, modèles 3D et logos du site : une semaine dans l'appareil du visiteur.
      { source: "/:dossier(images|tour|3d|logo)/:suite+", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};
export default config;
