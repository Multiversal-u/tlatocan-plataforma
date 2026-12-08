import React from "react";

interface TlatocanLogoProps {
  variant?: "reverse-horizontal" | "reverse-full" | "positive-full" | "symbol-only";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Componente oficial del logotipo vectorizado del Club de Debate Tlatocan.
 * Regla de marca: sobre fondos #112242 o vidrio marino usar siempre variantes reverse.
 */
export function TlatocanLogo({
  variant = "reverse-horizontal",
  size = "md",
  className = "",
}: TlatocanLogoProps) {
  if (variant === "reverse-horizontal") {
    const iconH = size === "sm" ? "h-7" : size === "lg" ? "h-11" : "h-9";
    const textCls =
      size === "sm"
        ? "text-sm tracking-[0.22em]"
        : size === "lg"
        ? "text-xl tracking-[0.24em]"
        : "text-base tracking-[0.22em]";

    return (
      <span className={`inline-flex items-center gap-3 select-none ${className}`}>
        <img
          src="/brand/symbol.svg"
          alt=""
          aria-hidden="true"
          className={`${iconH} w-auto invert brightness-0 [filter:brightness(0)_invert(96%)_sepia(6%)_saturate(250%)_hue-rotate(355deg)]`}
        />
        <span className="flex flex-col leading-none">
          <span className={`font-normal uppercase text-dorado ${textCls}`}>
            TLATOCAN
          </span>
          {size === "lg" && (
            <span className="mt-1 text-[10px] font-extralight uppercase tracking-[0.22em] text-crema/80">
              Club de Debate · FCA UNAM
            </span>
          )}
        </span>
      </span>
    );
  }

  if (variant === "symbol-only") {
    const h = size === "sm" ? "h-8" : size === "lg" ? "h-24" : "h-14";
    return (
      <img
        src="/brand/symbol.svg"
        alt="Emblema Club de Debate Tlatocan"
        className={`${h} w-auto select-none ${className}`}
      />
    );
  }

  const src =
    variant === "positive-full"
      ? "/brand/logo-positive.svg"
      : "/brand/logo-reverse.svg";
  const h = size === "sm" ? "h-16" : size === "lg" ? "h-44" : "h-28";

  return (
    <img
      src={src}
      alt="Club de Debate Tlatocan"
      className={`${h} w-auto select-none ${className}`}
    />
  );
}
