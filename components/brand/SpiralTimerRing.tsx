"use client";

import React from "react";

interface SpiralTimerRingProps {
  progress: number; // 0 a 1 (tiempo restante / total)
  isUrgent?: boolean;
  isRunning?: boolean;
  size?: number;
  children?: React.ReactNode;
}

/**
 * Anillo de actividad para cronómetros (único uso del motivo espiral como señal activa).
 */
export function SpiralTimerRing({
  progress,
  isUrgent = false,
  isRunning = false,
  size = 320,
  children,
}: SpiralTimerRingProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const stroke = 5;
  const radius = (size - stroke * 4) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);
  const innerRadius = radius - 14;

  const strokeColor = isUrgent ? "#e39a9a" : "#c5a059";

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        {/* Pista exterior */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(247, 245, 240, 0.12)"
          strokeWidth={stroke}
        />
        {/* Anillo interior sutil */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={innerRadius}
          fill="none"
          stroke={isRunning ? "rgba(197, 160, 89, 0.25)" : "rgba(247, 245, 240, 0.06)"}
          strokeWidth={1}
          strokeDasharray="4 6"
        />
        {/* Progreso activo */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 120ms linear, stroke 200ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
