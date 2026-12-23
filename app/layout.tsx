import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { MotionRoot } from "@/components/motion/MotionPrimitives";
import { CookieNotice } from "@/components/layout/CookieNotice";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SHORT_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

/**
 * Tipografía aprobada: Montserrat variable (pesos 100–900, normal e itálica, licencia SIL OFL).
 * Empaquetada localmente con next/font/local para máxima velocidad de carga y builds deterministas.
 */
const montserrat = localFont({
  src: [
    {
      path: "./fonts/montserrat-latin.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/montserrat-latin-italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-montserrat",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "sans-serif"],
});

export const viewport: Viewport = {
  themeColor: "#112242",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_SHORT_NAME} — FCA UNAM`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "Club de Debate Tlatocan",
    "FCA UNAM",
    "Modelo de Naciones Unidas",
    "MUN UNAM",
    "Protocolo Parlamentario",
    "Cámara de Senadores",
    "Debate universitario México",
    "Formación Integral FCA",
  ],
  authors: [{ name: SITE_SHORT_NAME }],
  creator: SITE_SHORT_NAME,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_MX",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  verification: {
    google: "qHHVE_7pkz0rNFT1n0_HeCbBKWzJ4KBINJ_wKH8NGSM",
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: SITE_SHORT_NAME,
  url: SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/icon-512.png`,
    width: 512,
    height: 512,
  },
  description: SITE_DESCRIPTION,
  parentOrganization: {
    "@type": "CollegeOrUniversity",
    name: "Facultad de Contaduría y Administración, Universidad Nacional Autónoma de México (FCA UNAM)",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-MX" className={montserrat.variable}>
      <body className="min-h-screen bg-editorial-grid text-marino antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <MotionRoot>{children}</MotionRoot>
        <CookieNotice />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
