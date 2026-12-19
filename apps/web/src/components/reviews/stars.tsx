"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

// ★★★★☆ — shows a whole-number rating (1–5).
export function Stars({
  rating,
  className,
}: {
  rating: number;
  className?: string;
}) {
  const t = useTranslations("reviews");
  return (
    <span
      className={cn("flex items-center gap-0.5", className)}
      role="img"
      aria-label={t("starsLabel", { rating })}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "size-4",
            n <= rating
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}

// Click a star to choose 1–5 (hover previews it). Works with the keyboard too (radio buttons).
export function StarInput({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("reviews");
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div
      role="radiogroup"
      aria-label={t("chooseStars")}
      className="flex items-center gap-1"
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t("starsLabel", { rating: n })}
          disabled={disabled}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          className="rounded p-0.5 focus-visible:ring-2 focus-visible:ring-brand-coral focus-visible:outline-none"
        >
          <Star
            className={cn(
              "size-8 transition-colors",
              n <= shown
                ? "fill-amber-400 text-amber-400"
                : "text-muted-foreground/40",
            )}
          />
        </button>
      ))}
      {shown > 0 && (
        <span className="ml-2 text-sm text-muted-foreground">
          {t(`starWords.${shown}`)}
        </span>
      )}
    </div>
  );
}
