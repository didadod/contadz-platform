"use client";

import React from "react";

interface LogoProps {
  compact?: boolean;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  light?: boolean;
}

/**
 * ContaDZ brand logo faithfully recreated from the official brand mark:
 * Blue oval/circle emblem containing a white upward arrow with an orange-red circle,
 * paired with "Conta" (blue) + "DZ" (dark forest green).
 */
export function ContaDZLogo({
  compact = false,
  showTagline = false,
  size = "md",
  light = false,
}: LogoProps) {
  const iconSize = size === "sm" ? 32 : size === "lg" ? 52 : 40;
  const textSize =
    size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-2xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none" dir="ltr">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ContaDZ logo mark"
      >
        <circle cx="50" cy="50" r="46" fill={light ? "#FFFFFF" : "#0B7EC8"} />
        <path
          d="M50 16 L76 76 L50 63 L24 76 Z"
          fill={light ? "#0B7EC8" : "#FFFFFF"}
          stroke={light ? "#0B7EC8" : "#FFFFFF"}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="48" r="11" fill="#E85D2A" />
      </svg>

      {!compact && (
        <div className="flex flex-col leading-tight">
          <div className={`${textSize} font-extrabold tracking-tight`}>
            <span className={light ? "text-white" : "text-[#0B7EC8]"}>Conta</span>
            <span className={light ? "text-[#DCFCE7]" : "text-[#0F3D25]"}>DZ</span>
          </div>
          {showTagline && (
            <span
              className={`text-[11px] font-medium ${
                light ? "text-blue-100" : "text-slate-600"
              }`}
              dir="rtl"
            >
              نظام محاسبي للتجار الإلكترونيين
            </span>
          )}
        </div>
      )}
    </div>
  );
}
