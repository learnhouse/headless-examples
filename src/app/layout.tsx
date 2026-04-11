import type { Metadata } from "next";
import {
  Nunito,
  Inter,
  Space_Grotesk,
  Orbitron,
  VT323,
  Playfair_Display,
  Wix_Madefor_Text,
} from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-kids",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-corporate",
  display: "swap",
});
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-mobile",
  display: "swap",
});
const orbitron = Orbitron({
  subsets: ["latin"],
  variable: "--font-vr",
  display: "swap",
});
const vt323 = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-retro",
  display: "swap",
});
const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-luxe",
  display: "swap",
});
const wixMadefor = Wix_Madefor_Text({
  subsets: ["latin"],
  variable: "--font-landing",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LearnHouse Theme Demo — 5 frontends, one API",
  description:
    "A demo showing how a single LearnHouse backend can power wildly different frontend experiences.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="landing"
      className={`${nunito.variable} ${inter.variable} ${spaceGrotesk.variable} ${orbitron.variable} ${vt323.variable} ${playfair.variable} ${wixMadefor.variable}`}
    >
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
