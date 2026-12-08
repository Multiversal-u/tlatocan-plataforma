import React from "react";

type LogoVariant =
  | "lockup" // horizontal: isotipo + CLUB DE DEBATE / TLATOCAN (barras, encabezados)
  | "vertical-reverse" // vertical claro (sobre #112242)
  | "vertical-positive" // vertical oscuro (solo sobre #f7f5f0)
  | "mark" // isotipo claro solo
  // Alias heredados
  | "reverse-horizontal"
  | "reverse-full"
  | "positive-full"
  | "symbol-only";

interface TlatocanLogoProps {
  variant?: LogoVariant;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  priority?: boolean;
}

// Relación de aspecto real de cada SVG (viewBox recortado al trazo, sin vacío)
const ASPECT = {
  lockup: 3.636,
  vertical: 0.9055,
  mark: 0.971,
} as const;

const HEIGHTS: Record<NonNullable<TlatocanLogoProps["size"]>, Record<keyof typeof ASPECT, number>> = {
  sm: { lockup: 40, vertical: 96, mark: 36 },
  md: { lockup: 52, vertical: 128, mark: 44 },
  lg: { lockup: 64, vertical: 176, mark: 64 },
  xl: { lockup: 88, vertical: 240, mark: 96 },
};

/**
 * Logotipo oficial vectorizado. Todas las variantes tienen el viewBox recortado
 * exactamente al trazo y los colores incrustados (sin filtros CSS), así que se
 * ve nítido y centrado. Regla de marca: sobre #112242 / vidrio marino usar
 * siempre las variantes claras (lockup, vertical-reverse, mark).
 */
export function TlatocanLogo({
  variant = "lockup",
  size = "md",
  className = "",
  priority = false,
}: TlatocanLogoProps) {
  const resolved =
    variant === "reverse-horizontal"
      ? "lockup"
      : variant === "reverse-full"
        ? "vertical-reverse"
        : variant === "positive-full"
          ? "vertical-positive"
          : variant === "symbol-only"
            ? "mark"
            : variant;

  const kind: keyof typeof ASPECT =
    resolved === "lockup" ? "lockup" : resolved === "mark" ? "mark" : "vertical";
  const src =
    resolved === "lockup"
      ? "/brand/lockup-reverse.svg"
      : resolved === "vertical-reverse"
        ? "/brand/logo-reverse.svg"
        : resolved === "vertical-positive"
          ? "/brand/logo-positive.svg"
          : "/brand/mark-reverse.svg";

  const h = HEIGHTS[size][kind];
  const w = Math.round(h * ASPECT[kind]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      width={w}
      height={h}
      alt="Club de Debate Tlatocan"
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
      draggable={false}
      className={`block shrink-0 select-none ${className}`}
      style={{ height: h, width: w }}
    />
  );
}
