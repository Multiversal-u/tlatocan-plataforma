"use client";

import React, { useState } from "react";

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  defaultVisible?: boolean;
  compact?: boolean;
}

/**
 * Campo de contraseña con botón de visibilidad (icono de trazo fino 1.4px,
 * sin dependencias externas) para validar lo escrito en login, registro y
 * creación/restablecimiento de contraseñas provisionales.
 */
export function PasswordInput({
  className = "",
  defaultVisible = false,
  compact = false,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(defaultVisible);

  return (
    <div className="relative flex w-full items-center">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={`w-full rounded-[12px] border border-marino/15 bg-crema-elevada text-marino placeholder:text-marino/45 focus:border-marino focus:bg-crema focus:outline-none transition-colors ${
          compact
            ? "py-1.5 pl-3 pr-9 text-xs font-normal"
            : "py-3 pl-4 pr-11 text-[15px] font-normal"
        } ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
        title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        className={`absolute right-1.5 flex items-center justify-center rounded-[8px] text-marino/60 transition-colors hover:bg-marino/8 hover:text-marino focus-visible:outline-2 focus-visible:outline-dorado cursor-pointer ${
          compact ? "h-7 w-7" : "h-9 w-9"
        }`}
      >
        {visible ? (
          <svg
            width={compact ? 15 : 18}
            height={compact ? 15 : 18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5.2 0-9.27-3.11-11-8 1.02-2.88 2.94-5.17 5.39-6.56" />
            <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c5.2 0 9.27 3.11 11 8a11.34 11.34 0 0 1-2.66 4.24" />
            <path d="M14.12 14.12a3 3 0 0 1-4.24-4.24" />
            <line x1="2" y1="2" x2="22" y2="22" />
          </svg>
        ) : (
          <svg
            width={compact ? 15 : 18}
            height={compact ? 15 : 18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
