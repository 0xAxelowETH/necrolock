import type { Metadata, Viewport } from "next";
import { Anton, IBM_Plex_Mono, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";

import { ClientIsland } from "@/components/client-island";
import { SiteFooter } from "@/components/necro/site-footer";
import { SiteHeader } from "@/components/necro/site-header";
import { TermsGate } from "@/components/necro/terms-gate";
import { DevOverflow } from "@/components/necro/dev-overflow";
import { Providers } from "@/components/providers";
import { site } from "@/lib/site";
import "./globals.css";

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"], weight: ["500", "600", "700"] });
const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: "400" });

const title = `${site.name}: liquidity locked for good`;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: title, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  keywords: ["Base", "token launchpad", "fair launch", "Uniswap v4", "Bankr", "Launch SDK"],
  openGraph: { type: "website", siteName: site.name, title, description: site.description, url: "/" },
  twitter: { card: "summary_large_image", title, description: site.description },
};

export const viewport: Viewport = {
  themeColor: "#060508",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${grotesk.variable} ${anton.variable} h-full antialiased`}>
      <body className="crypt-bg flex min-h-full flex-col">
        <Providers>
          <ClientIsland fallback={<div className="h-14 border-b border-line" />}>
            <SiteHeader />
          </ClientIsland>
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <ClientIsland>
            <TermsGate />
          </ClientIsland>
          <ClientIsland>
            <DevOverflow />
          </ClientIsland>
        </Providers>
      </body>
    </html>
  );
}
