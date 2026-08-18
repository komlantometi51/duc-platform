import type { Config } from "tailwindcss";

// Palette DUC — inspirée du cahier des charges (navy profond, ambre chantier,
// ardoise pour les surfaces, vert "conforme" pour les statuts validés).
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0F172A", // fond principal
        slate: {
          card: "#1E293B", // surfaces / cartes
          line: "#334155", // bordures, séparateurs
        },
        amber: {
          DEFAULT: "#F59E0B", // accent signature (casque de chantier / plan)
          dim: "#D97706",
        },
        fog: "#CBD5E1", // texte secondaire sur fond sombre
        signal: "#10B981", // états "conforme" / validé
        alert: "#EF4444", // manquants / retards
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      backgroundImage: {
        blueprint:
          "linear-gradient(rgba(245,158,11,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(245,158,11,0.06) 1px, transparent 1px)",
      },
      backgroundSize: {
        blueprint: "40px 40px",
      },
    },
  },
  plugins: [],
};

export default config;
