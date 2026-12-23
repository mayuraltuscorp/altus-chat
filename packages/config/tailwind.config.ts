import type { Config } from "tailwindcss";

/**
 * Shared design tokens. apps/web extends this and only adds its own
 * `content` globs — keeps spacing/color/typography scale identical across
 * web, admin and (via NativeWind, future) mobile.
 */
const sharedConfig: Partial<Config> = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f1f5ff",
          100: "#e2eaff",
          200: "#c4d4ff",
          300: "#9bb4ff",
          400: "#6d8cff",
          500: "#4661f0",
          600: "#3645d6",
          700: "#2c35ad",
          800: "#272f89",
          900: "#232b6e",
        },
        surface: {
          DEFAULT: "#ffffff",
          dark: "#0f1115",
        },
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.5rem",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
};

export default sharedConfig;
