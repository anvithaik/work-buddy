"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Phone, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { lookupPhone } from "@/lib/phone-lookup";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useFavorites } from "@/providers/favorites-provider";

// Result of the phone lookup for one worker.
// undefined = still loading · null = no valid number · "error" = the API call failed
type PhoneState = string | null | "error" | undefined;

// 📞 "Call" — opens the phone's dialer straight away with the worker's real number:
//   <a href="tel:+919876543210">  (no popup, no extra screen)
// - Logged out → login page, then back here (numbers are only for logged-in users).
// - No valid number saved → disabled button + a short reason.
// - Hidden on your own worker profile.
// `icon` = small round button (worker cards); otherwise a normal button with text.
export function CallButton({
  workerId,
  icon = false,
  showReason = false,
  className,
}: {
  workerId: string;
  icon?: boolean;
  showReason?: boolean; // write the "why disabled" text under the button
  className?: string;
}) {
  const t = useTranslations("call");
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();
  const { isOwn } = useFavorites();
  const loggedIn = status === "ready" && !!user;
  const userId = user?._id ?? null;
  const [result, setResult] = useState<{ key: string; phone: PhoneState }>();

  // The key ties a result to THIS user + worker, so an old answer is never shown for another.
  const key = `${userId}:${workerId}`;
  const phone: PhoneState = result?.key === key ? result.phone : undefined;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    lookupPhone(userId, workerId)
      .then(
        (p) =>
          !cancelled && setResult({ key: `${userId}:${workerId}`, phone: p }),
      )
      .catch(
        () =>
          !cancelled &&
          setResult({ key: `${userId}:${workerId}`, phone: "error" }),
      );
    return () => {
      cancelled = true;
    };
  }, [userId, workerId]);

  if (isOwn(workerId)) return null;

  const shape = icon ? "rounded-full bg-background/90" : "";
  const size = icon ? "icon" : "default";

  // Logged out (or auth still loading): the button takes them to login.
  if (!loggedIn) {
    const loading = status === "loading";
    return (
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={loading}
        className={cn(shape, className)}
        aria-label={t("call")}
        title={t("loginToCall")}
        onClick={() => {
          toast.info(t("loginToCall"));
          router.push(`/login?next=${encodeURIComponent(pathname)}`);
        }}
      >
        <Phone />
        {!icon && t("call")}
      </Button>
    );
  }

  // A real number → a plain link to the dialer.
  if (typeof phone === "string" && phone !== "error") {
    return (
      <Button
        asChild
        variant={icon ? "outline" : "default"}
        size={size}
        className={cn(
          shape,
          !icon && "bg-emerald-600 text-white hover:bg-emerald-700",
          className,
        )}
      >
        <a
          href={`tel:+91${phone}`}
          aria-label={t("callNumber", { phone })}
          title={`+91 ${phone}`}
        >
          <Phone className={cn(icon && "text-emerald-600")} />
          {!icon && t("call")}
        </a>
      </Button>
    );
  }

  // Loading, no number, or lookup failed → disabled, with the reason.
  const reason =
    phone === undefined
      ? t("loading")
      : phone === null
        ? t("noPhone")
        : t("loadError");
  return (
    <span
      className={cn("inline-flex flex-col gap-1", !icon && "self-start")}
      title={reason}
    >
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled
        className={cn(shape, className)}
        aria-label={`${t("call")} — ${reason}`}
      >
        {phone === undefined ? <Phone /> : <PhoneOff />}
        {!icon && t("call")}
      </Button>
      {showReason && phone !== undefined && (
        <span className="text-xs text-muted-foreground">{reason}</span>
      )}
    </span>
  );
}
