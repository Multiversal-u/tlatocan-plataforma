import React from "react";

/**
 * Cápsula flotante institucional de vidrio esmerilado marino (diseño Figma 5:4 / 8:18).
 * Altura fija de 64px, esquinas pill (`rounded-full`) y fondo translúcido `glass-navy`
 * con brillo especular interior para que el logotipo claro destaque con alto contraste
 * mientras el contenido fluye por detrás al hacer scroll.
 */
export function SiteHeader({
  logo,
  center,
  actions,
  below,
}: {
  logo: React.ReactNode;
  center?: React.ReactNode;
  actions?: React.ReactNode;
  below?: React.ReactNode;
}) {
  return (
    <header className="pointer-events-none sticky top-3 z-40 w-full px-3 sm:px-6 lg:px-10">
      <div className="glass-navy pointer-events-auto mx-auto flex h-[64px] max-w-[1340px] items-center justify-between gap-4 rounded-full pl-5 pr-3 sm:pl-6 sm:pr-3.5">
        <div className="flex shrink-0 items-center">{logo}</div>
        {center ? (
          <nav
            aria-label="Navegación principal"
            className="hidden flex-1 items-center justify-center gap-1 md:flex"
          >
            {center}
          </nav>
        ) : (
          <div className="flex-1" />
        )}
        <div className="flex shrink-0 items-center gap-2.5">{actions}</div>
      </div>
      {below ? (
        <div className="pointer-events-auto mx-auto mt-2 max-w-[1340px] md:hidden">
          {below}
        </div>
      ) : null}
    </header>
  );
}
