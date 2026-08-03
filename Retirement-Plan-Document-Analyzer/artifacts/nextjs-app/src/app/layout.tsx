// Root layout: loads fonts, applies global brand styles, and wraps every page in the app shell.
import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

// BRAND ASSUMPTION: Avenir Next and Reckless Neue are licensed fonts unavailable
// in the Replit environment. Per the brand guide we use the documented fallbacks:
// Inter for Avenir Next, Source Serif for Reckless Neue.
const avenir = Inter({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-avenir",
  display: "swap",
});

const reckless = Source_Serif_4({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-reckless",
  display: "swap",
});

export const metadata: Metadata = {
  title: "OneDigital · Plan Document Analyzer",
  description:
    "Internal tool for OneDigital relationship managers to analyze 401(k) plan documents.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: dev tooling and browser extensions (e.g. Scribe
    // recorder, Replit devtools) inject attributes/scripts into <html>/<head>
    // after SSR, which would otherwise trip React's hydration check.
    <html
      lang="en"
      className={`${avenir.variable} ${reckless.variable}`}
      suppressHydrationWarning
    >
      {/* Material Symbols Rounded — used by the MaterialIcon component.
          The `precedence` prop opts into React 19's stylesheet hoisting so the
          tag is moved into <head> consistently on server and client, avoiding
          the "cannot render <link> outside the main document" warning and any
          hydration mismatches caused by dev-tooling injecting into <head>. */}
      <link
        rel="stylesheet"
        precedence="default"
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,1,0&display=swap"
      />
      <body className="bg-off-white text-dark-neutral antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
