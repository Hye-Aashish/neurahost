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
        // Overridden at runtime by the white-label settings (BrandingProvider).
        ink: {
          DEFAULT: "rgb(var(--ink-rgb) / <alpha-value>)",
          muted: "#5B5F66",
          subtle: "#8C9199",
        },
        hairline: {
          DEFAULT: "#E5E7EB",
          dark: "#D1D5DB",
        },
        crimson: {
          DEFAULT: "rgb(var(--crimson-rgb) / <alpha-value>)",
          hover: "rgb(var(--crimson-hover-rgb) / <alpha-value>)",
          deep: "rgb(var(--crimson-hover-rgb) / <alpha-value>)",
          tint: "rgb(var(--crimson-tint-rgb) / <alpha-value>)",
        },
        neutral: {
          surface: "#F6F7F8",
          card: "#FFFFFF",
        },
        paper: {
          DEFAULT: "#FFFFFF",
          pure: "#FFFFFF",
        },
        cream: {
          DEFAULT: "#FFFFFF",
          dark: "#F6F7F8",
        },
        butter: {
          DEFAULT: "#F2C14E",
        },
        success: {
          DEFAULT: "#1E7B4F",
          bg: "#EBF6F0",
        },
      },
      fontFamily: {
        sans: ["var(--font-portal-body)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        hand: ["var(--font-display)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "monospace"],
      },
      maxWidth: {
        site: "1200px",
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
        lg: "8px",
        xl: "12px",
        '2xl': "16px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(0, 0, 0, 0.05)",
        'card-hover': "0 6px 16px rgba(0, 0, 0, 0.08)",
        dropdown: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05)",
      },
    },
  },
  plugins: [],
};
export default config;
