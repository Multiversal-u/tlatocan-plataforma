import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

/**
 * Tipografía aprobada: Montserrat (versión delgada 100/200 para display y subtítulos,
 * 300/400/500/600 para lectura extensa, formularios y tablas operativas).
 *
 * Nota sobre Aquatico Regular: el archivo entregado es de licencia "Personal Use"
 * (prohíbe incrustarlo en web sin licencia comercial y carece de acentos/ñ).
 * Cuando el club adquiera la licencia web comercial, se puede cargar con next/font/local
 * desde public/fonts/Aquatico-Regular.woff2 y asignarla a --font-display en el componente <Display>.
 */
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["100", "200", "300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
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
      <body className="min-h-screen bg-crema text-marino antialiased">
        {children}
      </body>
    </html>
  );
}
