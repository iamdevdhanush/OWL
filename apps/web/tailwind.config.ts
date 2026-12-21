import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        owl: {
          obsidian: "#171416",
          burgundy: "#542638",
          wine: "#793D53",
          porcelain: "#F4F0EB",
          ivory: "#FBF8F4",
          rose: "#B98B99",
          graphite: "#292326",
          ash: "#898087",
          border: "var(--owl-border)",
          bg: "var(--owl-bg)",
          surface: "var(--owl-surface)",
          elevated: "var(--owl-elevated)",
          text: "var(--owl-text)",
          muted: "var(--owl-muted)",
          primary: "var(--owl-primary)",
          primaryHover: "var(--owl-primary-hover)",
          highlight: "var(--owl-highlight)",
          success: "#648675",
          warning: "#B58A62",
          error: "#B76C70",
          info: "#8C8199",
        },
      },
    },
  },
  plugins: [],
};

export default config;
