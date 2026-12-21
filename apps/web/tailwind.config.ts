import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        owl: {
          bg: "#F2F1EC",
          surface: "#FBFBF8",
          secondary: "#EAE8E1",
          text: "#111111",
          muted: "#5E5E58",
          border: "#111111",
          subtle: "#D5D3CB",
          accent: "#F23D00",
          success: "#15803D",
          warning: "#B45309",
          error: "#DC2626",
          info: "#334155",
        },
      },
    },
  },
  plugins: [],
};

export default config;
