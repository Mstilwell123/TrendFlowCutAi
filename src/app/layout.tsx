import type { Metadata, Viewport } from "next";
import { Figtree, Geist } from "next/font/google";
import { cookies } from "next/headers";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

const golden = Figtree({
  variable: "--font-golden",
  subsets: ["latin"],
});

const cool = Geist({
  variable: "--font-cool",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TrendFlow",
  description: "Talk to your phone. Send a sales video everywhere.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="en" data-theme={theme} className={`${golden.variable} ${cool.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
