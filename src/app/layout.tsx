import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { Suspense, ViewTransition } from "react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AccountMenu, AccountMenuFallback } from "@/components/layout/AccountMenu";
import { SiteHeader, SiteHeaderView } from "@/components/layout/SiteHeader";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { INTRO_SCRIPT, Intro } from "@/components/motion/Intro";
import { site } from "@/lib/site";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face", display: "swap" });
const body = Manrope({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const code = JetBrains_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: `${site.name}: ${site.tagline}`,
    description: site.description,
  },
  twitter: { card: "summary_large_image", title: `${site.name}: ${site.tagline}`, description: site.description },
};

export const viewport: Viewport = {
  themeColor: "#070a13",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const account = (
    <Suspense fallback={<AccountMenuFallback />}>
      <AccountMenu />
    </Suspense>
  );
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${code.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      </head>
      <body className="grain">
        <a
          href="#main"
          className="fixed left-4 top-4 z-[200] -translate-y-24 rounded-full bg-volt-fill px-4 py-2 text-sm font-semibold text-volt-ink focus:translate-y-0"
        >
          Skip to content
        </a>
        <Intro />
        <SmoothScroll>
          <Suspense fallback={<SiteHeaderView account={account} pathname={null} />}>
            <SiteHeader account={account} />
          </Suspense>
          <ViewTransition default="none" update="page">
            <main id="main">{children}</main>
          </ViewTransition>
          <SiteFooter />
        </SmoothScroll>
      </body>
    </html>
  );
}
