import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description:
    "Acceso a la plataforma académica y operativa del Club de Debate Tlatocan (FCA UNAM) para miembros, Mesa Directiva y externos MUN.",
  alternates: { canonical: "/login" },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
