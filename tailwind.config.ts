import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: "#0B7EC8",
          "blue-dark": "#075F99",
          "blue-light": "#E8F4FC",
          green: "#15803D",
          "green-dark": "#0F3D25",
          "green-light": "#DCFCE7",
          red: "#DC2626",
          "red-light": "#FEE2E2",
          orange: "#E85D2A",
          ink: "#0F172A",
          muted: "#64748B",
          line: "#E2E8F0",
          surface: "#F8FAFC",
        },
      },
      fontFamily: {
        sans: [
          "Cairo",
          "IBM Plex Sans Arabic",
          "Inter",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)",
        elevated: "0 10px 25px -5px rgba(11, 126, 200, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
