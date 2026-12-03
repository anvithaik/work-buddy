"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ClipboardCheck, Loader2 } from "lucide-react";
import type { VerificationStatus } from "@workbuddy/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/lib/api";

// Admin dashboard card: "N applications are waiting for review" → /admin/workers
export function WorkerApplicationsCard() {
  const t = useTranslations("admin");
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get<Record<VerificationStatus, number>>("/admin/workers/counts")
      .then(({ data }) => setPending(data.pending))
      .catch((err: unknown) => {
        console.error("[admin] Could not load counts:", err);
        setFailed(true);
      });
  }, []);

  return (
    <Card className="border-brand-cyan/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck className="text-brand-cyan-dark" />
          {t("cardTitle")}
        </CardTitle>
        <CardDescription>
          {failed ? (
            t("loadError")
          ) : pending === null ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            t("cardBody", { count: pending })
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          asChild
          className="bg-brand-cyan text-brand-navy hover:bg-brand-cyan/85"
        >
          <Link href="/admin/workers">{t("open")}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
