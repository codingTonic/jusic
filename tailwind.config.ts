import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18202f",
        muted: "#64748b",
        panel: "#ffffff",
        line: "#dce3ec",
        positive: "#0f766e",
        warning: "#b7791f",
        danger: "#b42318"
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.05), 0 12px 32px rgba(15, 23, 42, 0.04)",
        soft: "0 18px 45px rgba(15, 23, 42, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
