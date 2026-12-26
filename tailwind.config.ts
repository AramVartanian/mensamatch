import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";
import plugin from "tailwindcss/plugin";

const token = (name: string) => `oklch(var(--${name}) / <alpha-value>)`;
const pair = (name: string) => ({ DEFAULT: token(name), foreground: token(`${name}-foreground`) });

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Funnel Sans Variable"', "system-ui", "sans-serif"],
        display: ['"Funnel Display Variable"', '"Funnel Sans Variable"', "system-ui", "sans-serif"],
      },
      colors: {
        // Lines are ink at a fixed low alpha (see index.css).
        border: "oklch(var(--foreground) / var(--line-alpha))",
        input: "oklch(var(--foreground) / var(--input-alpha))",
        ring: token("ring"),
        background: token("background"),
        foreground: token("foreground"),
        tint: token("tint"),
        hover: token("hover"),
        primary: pair("primary"),
        secondary: pair("secondary"),
        destructive: pair("destructive"),
        muted: pair("muted"),
        accent: pair("accent"),
        popover: pair("popover"),
        card: pair("card"),
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      transitionTimingFunction: {
        out: "var(--ease-out)",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [
    animate,
    // "big:" applies when the iPhone's text size is set well above the standard one (src/lib/textSize.ts).
    plugin(({ addVariant }) => addVariant("big", ':root[data-text="large"] &')),
  ],
} satisfies Config;
