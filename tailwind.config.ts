import type { Config } from "tailwindcss";

// Colors map to the CSS variables from reference-design.html so light/dark
// mode switches automatically. (Opacity modifiers like bg-brand/10 don't work
// with var() colors — use color-mix() arbitrary values instead.)
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  // The public site ports the reference CSS verbatim, which was written
  // against browser defaults — so Tailwind's preflight reset is disabled.
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        line: "var(--line)",
        brand: "var(--brand)",
        bi: "var(--bi)",
        accent: "var(--accent)",
        hero: "var(--hero)",
      },
      fontFamily: {
        display: ["Archivo", '"Arial Black"', "sans-serif"],
        sans: ['"DM Sans"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
