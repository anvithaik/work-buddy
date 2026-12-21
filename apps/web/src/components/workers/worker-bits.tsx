"use client";

import { useTranslations } from "next-intl";
import { Heart, Star } from "lucide-react";
import type { AvailabilityStatus } from "@workbuddy/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFavorites } from "@/providers/favorites-provider";

// ♥ Save / unsave a worker. Hidden for admins and on the user's own worker profile.
export function FavoriteButton({
  workerId,
  className,
}: {
  workerId: string;
  className?: string;
}) {
  const t = useTranslations("favorites");
  const { canSave, isSaved, isOwn, toggle } = useFavorites();
  if (!canSave || isOwn(workerId)) return null;
  const saved = isSaved(workerId);
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={cn("rounded-full bg-background/90", className)}
      aria-pressed={saved}
      aria-label={saved ? t("unsave") : t("save")}
      title={saved ? t("unsave") : t("save")}
      onClick={() => void toggle(workerId)}
    >
      <Heart className={cn(saved && "fill-red-500 text-red-500")} />
    </Button>
  );
}

// "You" tag on the logged-in worker's own profile (in lists and on the profile page).
export function OwnProfileBadge({
  workerId,
  onDark = false,
}: {
  workerId: string;
  onDark?: boolean; // on the dark profile header: white tag
}) {
  const t = useTranslations("workers");
  const { isOwn } = useFavorites();
  if (!isOwn(workerId)) return null;
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-semibold",
        onDark ? "bg-white text-brand-indigo" : "bg-brand-indigo text-white",
      )}
    >
      {t("you")}
    </span>
  );
}

// ★ 4.5 (12) — or "New" when nobody has reviewed yet (reviews arrive in Phase 7).
export function RatingStars({ avg, count }: { avg: number; count: number }) {
  const t = useTranslations("workers");
  if (count === 0)
    return (
      <span className="text-sm text-muted-foreground">{t("newWorker")}</span>
    );
  return (
    <span className="flex items-center gap-1 text-sm">
      <Star className="size-4 fill-amber-400 text-amber-400" />
      <span className="font-medium">{avg.toFixed(1)}</span>
      <span className="text-muted-foreground">({count})</span>
    </span>
  );
}

const DOT: Record<AvailabilityStatus, string> = {
  available: "bg-emerald-500",
  busy: "bg-amber-500",
  offline: "bg-slate-400",
};

// ● Available / Busy / Offline (the worker sets this in Phase 5).
export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const t = useTranslations("workers.availability");
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={cn("size-2 rounded-full", DOT[status])} />
      {t(status)}
    </span>
  );
}
