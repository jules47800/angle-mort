import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Polices auto-hébergées au build : aucune requête vers Google pendant une séance.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const tight = Inter_Tight({ variable: "--font-tight", subsets: ["latin"], weight: ["600", "700", "800"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: { default: "Angle mort", template: "%s · Angle mort" },
  description: "Parie sur ton interface, puis regarde de vrais humains la tester. Angle mort mesure l'écart.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#F4F2ED", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${tight.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
