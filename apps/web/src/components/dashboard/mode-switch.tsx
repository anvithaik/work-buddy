"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, HardHat } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AppUser } from "@/lib/types";

// The "Switch to Worker" option on the common dashboard, and the way back.
// - common dashboard, not a worker yet → card → worker application page (/become-worker)
// - common dashboard, approved worker  → card → worker side (/worker)
// - worker side                        → "Switch to Customer" → back to /dashboard
export function ModeSwitch({
  user,
  side,
}: {
  user: AppUser;
  side: "user" | "worker";
}) {
  const t = useTranslations("dashboard");

  if (side === "worker") {
    return (
      <Button asChild variant="outline" className="self-start">
        <Link href="/dashboard">
          <ArrowLeftRight />
          {t("switchToCustomer")}
        </Link>
      </Button>
    );
  }

  const approved = user.roles.includes("worker");
  return (
    <Card className="border-brand-cyan/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardHat className="text-brand-cyan-dark" />
          {approved ? t("workerReadyTitle") : t("becomeWorkerTitle")}
        </CardTitle>
        <CardDescription>
          {approved ? t("workerReadyBody") : t("becomeWorkerBody")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          asChild
          className="bg-brand-cyan text-brand-navy hover:bg-brand-cyan/85"
        >
          <Link href={approved ? "/worker" : "/become-worker"}>
            <ArrowLeftRight />
            {t("switchToWorker")}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
