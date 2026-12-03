"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import {
  REPORT_LIMITS,
  REPORT_REASONS,
  type ReportReason,
} from "@workbuddy/shared";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";

// What is being reported (decides which id goes to POST /reports).
export type ReportTargetProps =
  | { targetType: "worker"; workerId: string }
  | { targetType: "customer"; requestId: string }
  | { targetType: "review"; reviewId: string };

// "Report" → a small form opens right here: reason (list) + explanation → sent to the admin.
// Hidden for admins. Logged out → login first.
export function ReportButton({
  target,
  label,
  className,
}: {
  target: ReportTargetProps;
  label?: string;
  className?: string;
}) {
  const t = useTranslations("reports");
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (user?.roles.includes("admin")) return null;

  const detailsOk = details.trim().length >= REPORT_LIMITS.detailsMin;

  async function send() {
    if (!reason || !detailsOk) return;
    setBusy(true);
    try {
      await api.post("/reports", {
        ...target,
        reason,
        details: details.trim(),
      });
      toast.success(t("sent"));
      setSent(true);
      setOpen(false);
    } catch (err) {
      console.error("[report] Could not send:", err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : t("error"),
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        {t("thanks")}
      </p>
    );

  if (!open)
    return (
      <Button
        variant="ghost"
        size="sm"
        className={cn("self-start text-muted-foreground", className)}
        onClick={() => {
          if (status !== "ready") {
            router.push(`/login?next=${encodeURIComponent(pathname)}`);
            return;
          }
          setOpen(true);
        }}
      >
        <Flag />
        {label ?? t("report")}
      </Button>
    );

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-3 rounded-lg border border-destructive/30 p-4",
        className,
      )}
    >
      <p className="text-sm font-medium">{label ?? t("report")}</p>
      <Select
        value={reason}
        onValueChange={(v) => setReason(v as ReportReason)}
      >
        <SelectTrigger className="w-full sm:w-72" aria-label={t("reason")}>
          <SelectValue placeholder={t("chooseReason")} />
        </SelectTrigger>
        <SelectContent>
          {REPORT_REASONS.map((r) => (
            <SelectItem key={r} value={r}>
              {t(`reasons.${r}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Textarea
        rows={3}
        value={details}
        maxLength={REPORT_LIMITS.detailsMax}
        placeholder={t("detailsPlaceholder")}
        aria-label={t("details")}
        onChange={(e) => setDetails(e.target.value)}
      />
      {!detailsOk && (
        <p className="text-xs text-muted-foreground">
          {t("detailsMin", { min: REPORT_LIMITS.detailsMin })}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          variant="destructive"
          disabled={!reason || !detailsOk || busy}
          onClick={() => void send()}
        >
          {busy ? t("sending") : t("send")}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
