import type { Metadata } from "next";
import localFont from "next/font/local";
import { MotionRoot } from "@/components/motion/MotionPrimitives";
import "./globals.css";

/**
 * Tipografía aprobada: Montserrat variable (pesos 100–900, normal e itálica, licencia SIL OFL).
 * Empaquetada localmente con next/font/local para evitar fallos intermitentes de Google Fonts
 * en builds de Vercel sin caché y garantizar carga instantánea desde el mismo origen.
 *
 * Nota sobre Aquatico Regular: el archivo entregado es de licencia "Personal Use"
 * (prohíbe incrustarlo en web sin licencia comercial y carece de acentos/ñ).
 * Cuando el club adquiera la licencia web comercial, se puede cargar con next/font/local
 * desde app/fonts/Aquatico-Regular.woff2 y asignarla a --font-display en el componente <Display>.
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

export const metadata: Metadata = {
  title: "Club de Debate Tlatocan — FCA UNAM",
  description:
    "Plataforma académica y operativa del Club de Debate Tlatocan de la Facultad de Contaduría y Administración, UNAM. Protocolo ONU y Protocolo Parlamentario.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-MX" className={montserrat.variable}>
      <body className="min-h-screen bg-editorial-grid text-marino antialiased">
        <MotionRoot>{children}</MotionRoot>
      </body>
    </html>
  );
}
