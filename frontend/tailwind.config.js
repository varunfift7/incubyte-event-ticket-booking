/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Syne"', '"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: [
          '"Plus Jakarta Sans"',
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "sans-serif",
        ],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        obsidian: {
          950: "#111113",
          900: "#17171a",
          850: "#1c1c20",
          800: "#232328",
          700: "#2e2e35",
        },
        brand: {
          50: "#fff3ef",
          100: "#ffe3d9",
          200: "#ffc4b0",
          300: "#ff9b7d",
          400: "#ff7852",
          500: "#f2643d",
          600: "#d94d27",
          700: "#b53b1b",
          800: "#913018",
          900: "#752916",
        },
        cream: "#f7f6f3",
      },
      boxShadow: {
        soft: "0 8px 24px -6px rgba(0, 0, 0, 0.45)",
        elevated: "0 20px 50px -12px rgba(0, 0, 0, 0.65)",
        glow: "0 0 32px -4px rgba(242, 100, 61, 0.35)",
      },
    },
  },
  plugins: [],
};
