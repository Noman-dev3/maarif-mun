import Performance from "@/components/site/Performance";
import type { Metadata, Viewport } from "next";
import "@fontsource/libre-caslon-display/400.css";
import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/400-italic.css";
import "@fontsource-variable/instrument-sans/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "MAARIF MUN — 2nd Edition · 29–31 January 2027",
  description: "MAARIF MUN 2nd Edition — 29 to 31 January 2027 at Pak-Turk Maarif International Schools & Colleges, Hayatabad Campus, Peshawar. Seven committees, three days of diplomacy. Register online.",
  openGraph: {
    title: "MAARIF MUN — 2nd Edition · 29–31 January 2027",
    description: "29–31 January 2027 · Hayatabad Campus, Peshawar. Seven committees, three days of diplomacy, debate and resolution.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1e47",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          if (!/[/]admin([/]|$)/.test(location.pathname)) {
            let theme;
            try { theme = localStorage.getItem("mmun-theme"); } catch {}
            document.documentElement.dataset.theme = theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
          }` }} />
      </head>
      <body>{children}<Performance /></body>
    </html>
  );
}
