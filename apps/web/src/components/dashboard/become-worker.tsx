"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { HardHat, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/auth/page-loader";
import { useAuth } from "@/providers/auth-provider";

// Worker application page (opened by "Switch to Worker"). Phase 3 puts the Worker
// Registration Form here, then shows the status (pending / rejected) until an admin
// approves — only then does the account get the "worker" role.
export function BecomeWorker() {
  const t = useTranslations("becomeWorker");
  const { user } = useAuth();
  const router = useRouter();
  const alreadyWorker = !!user?.roles.includes("worker");

  // Already an approved worker → go straight to the worker side.
  useEffect(() => {
    if (alreadyWorker) {
      router.replace("/worker");
    }
  }, [alreadyWorker, router]);

  if (alreadyWorker) return <PageLoader />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <HardHat className="text-brand-cyan-dark" />
            {t("title")}
          </CardTitle>
          <CardDescription>{t("body")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Alert>
            <Info className="text-brand-cyan-dark" />
            <AlertDescription>{t("comingSoon")}</AlertDescription>
          </Alert>
          <Button asChild variant="outline" className="self-start">
            <Link href="/dashboard">{t("back")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
