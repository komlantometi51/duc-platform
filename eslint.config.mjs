import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [...next, ...ts,
  // Une scène 3D se met à jour image par image, hors du rendu de React : ses objets sont modifiés exprès.
  { files: ["src/components/visite/scene-*.tsx"], rules: { "react-hooks/immutability": "off" } }, { ignores: [".next/**", "supabase/functions/**", "src/lib/base.types.ts", "public/**", "playwright-report/**", "test-results/**"] }];
export default config;
