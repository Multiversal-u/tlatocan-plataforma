import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inscripción al Club",
  description:
    "Solicitud de ingreso gratuita al Club de Debate Tlatocan de la Facultad de Contaduría y Administración, UNAM. Registro abierto todo el semestre sin experiencia previa.",
  alternates: { canonical: "/inscripcion" },
};

export default function InscripcionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
