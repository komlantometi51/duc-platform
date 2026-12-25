import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [...next, ...ts, { ignores: [".next/**", "supabase/functions/**", "src/lib/base.types.ts", "public/**", "playwright-report/**", "test-results/**"] }];
export default config;
