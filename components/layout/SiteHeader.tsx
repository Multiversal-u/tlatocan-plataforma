import React from "react";

/**
 * Barra superior institucional a todo el ancho. Fondo marino (vidrio esmerilado
 * con respaldo opaco) para que el logotipo claro siempre tenga alto contraste.
 * Va pegada al borde superior y SIN margen inferior: el contenido arranca justo
 * debajo de ella.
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
    <header className="sticky top-0 z-40 w-full border-b border-dorado/30 bg-marino shadow-[0_8px_24px_rgba(17,34,66,0.18)]">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-6 px-4 sm:px-8">
        <div className="flex shrink-0 items-center">{logo}</div>
        {center ? (
          <nav
            aria-label="Navegación principal"
            className="hidden flex-1 items-center justify-center gap-1.5 md:flex"
          >
            {center}
          </nav>
        ) : (
          <div className="flex-1" />
        )}
        <div className="flex shrink-0 items-center gap-3">{actions}</div>
      </div>
      {below}
    </header>
  );
}
