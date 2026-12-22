import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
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

