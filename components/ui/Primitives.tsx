import React from "react";
export { PasswordInput } from "./PasswordInput";

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "glass" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dorado";

  const sizes = {
    sm: "px-3.5 py-2 text-xs rounded-[10px]",
    md: "px-5 py-2.5 text-sm rounded-[12px]",
    lg: "px-7 py-3.5 text-[15px] rounded-[14px]",
  };

  const variants = {
    // Regla de contraste WCAG: dorado relleno con texto marino (6.4:1)
    primary: "bg-dorado text-marino hover:bg-[#d1ae68]",
    secondary: "bg-marino text-crema hover:bg-marino-elevado",
    outline:
      "border border-marino/30 text-marino bg-transparent hover:bg-marino/5",
    glass:
      "glass-on-navy text-crema hover:bg-crema/10",
    danger: "bg-ladrillo text-crema hover:bg-[#822323]",
  };

  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-[12px] border border-marino/15 bg-crema-elevada px-4 py-3 text-[15px] font-normal text-marino placeholder:text-marino/45 focus:border-marino focus:bg-crema focus:outline-none transition-colors ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full rounded-[12px] border border-marino/15 bg-crema-elevada px-4 py-3 text-[15px] font-normal text-marino focus:border-marino focus:bg-crema focus:outline-none transition-colors ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-[12px] border border-marino/15 bg-crema-elevada px-4 py-3 text-[15px] font-normal text-marino placeholder:text-marino/45 focus:border-marino focus:bg-crema focus:outline-none transition-colors ${className}`}
      {...props}
    />
  );
}

export function SupabaseNotice({ context }: { context?: string }) {
  return (
    <div className="rounded-[16px] border border-marino/15 bg-crema-elevada p-5 text-sm text-marino">
      <p className="font-semibold uppercase tracking-[0.1em] text-xs text-marino/75">
        Modo local sin credenciales de Supabase
      </p>
      <p className="mt-1.5 font-normal text-marino/85 leading-relaxed">
        {context ??
          "Conecta tu proyecto de Supabase en .env.local (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY) y ejecuta las migraciones en supabase/migrations/ para activar persistencia real."}
      </p>
    </div>
  );
}
