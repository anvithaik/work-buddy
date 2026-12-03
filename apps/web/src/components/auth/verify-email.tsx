"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { sendEmailVerification } from "firebase/auth";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import { authErrorKey } from "@/lib/auth-errors";
import { homePath } from "@/lib/types";
import { AuthCard } from "./auth-card";
import { PageLoader } from "./page-loader";

export function VerifyEmail() {
  const t = useTranslations("auth");
  const router = useRouter();
  const { status, firebaseUser, user, refresh, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  // Move on as soon as the situation changes (verified → registered → dashboard).
  useEffect(() => {
    if (status === "signed-out") router.replace("/login");
    else if (status === "needs-profile") router.replace("/complete-profile");
    else if (status === "ready" && user) router.replace(homePath(user));
  }, [status, user, router]);

  if (status !== "unverified" || !firebaseUser) return <PageLoader />;

  async function onChecked() {
    setChecking(true);
    try {
      await refresh(); // reloads the Firebase user and re-checks with the API
      if (firebaseUser && !firebaseUser.emailVerified) toast.info(t("verify.notYet"));
    } catch (err) {
      toast.error(t(`errors.${authErrorKey(err)}`));
    } finally {
      setChecking(false);
    }
  }

  async function onResend() {
    if (!firebaseUser) return;
    setResending(true);
    try {
      await sendEmailVerification(firebaseUser);
      toast.success(t("verify.resent"));
    } catch (err) {
      toast.error(t(`errors.${authErrorKey(err)}`));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthCard title={t("verify.title")}>
      <div className="flex flex-col items-center gap-4 text-center">
        <MailCheck className="size-12 text-brand-cyan-dark" />
        <p>{t("verify.body", { email: firebaseUser.email ?? "" })}</p>
        <p className="text-sm text-muted-foreground">{t("verify.spamHint")}</p>
        <Button className="h-10 w-full" onClick={onChecked} disabled={checking}>
          {checking && <Loader2 className="animate-spin" />}
          {t("verify.checked")}
        </Button>
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" onClick={onResend} disabled={resending}>
            {resending && <Loader2 className="animate-spin" />}
            {t("verify.resend")}
          </Button>
          <Button variant="ghost" className="flex-1" onClick={() => void logout()}>
            {t("verify.otherAccount")}
          </Button>
        </div>
      </div>
    </AuthCard>
  );
}
