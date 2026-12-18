import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        owl: {
          bg: "#F7F7F5",
          surface: "#FFFFFF",
          secondary: "#F1F1ED",
          text: "#20211F",
          muted: "#777873",
          border: "#E8E8E3",
          accent: "#C66A45",
          success: "#347A57",
          warning: "#B27A32",
          error: "#B94A48",
          info: "#65758A",
        },
      },
    },
  },
  plugins: [],
};

export default config;

