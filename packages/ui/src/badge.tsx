import * as React from "react";

export type BadgeVariant =
  | "scheduled"
  | "sent"
  | "failed"
  | "rate_limited"
  | "neutral"
  | "success"
  | "warning";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  time?: string | null;
  children?: React.ReactNode;
}

export function Badge({
  variant = "neutral",
  time,
  children,
  className = "",
  ...props
}: BadgeProps) {
  const baseClasses =
    "inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium transition select-none";

  const variantClasses: Record<BadgeVariant, string> = {
    scheduled: "bg-amber-50 text-amber-800 border border-amber-200/70",
    sent: "bg-gray-100 text-gray-700 border border-transparent",
    failed: "bg-rose-50 text-rose-700 border border-rose-200",
    rate_limited: "bg-orange-50 text-orange-700 border border-orange-200",
    neutral: "bg-gray-100 text-gray-700 border border-transparent",
    success: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border border-amber-200",
  };

  return (
    <span
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {variant === "scheduled" && (
        <svg
          className="w-3 h-3 text-amber-600 mr-0.5 shrink-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      )}
      {time ? <span>{time}</span> : children}
    </span>
  );
}
