"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { sendPasswordResetEmail } from "firebase/auth";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { TextField } from "@/components/forms/text-field";
import { auth } from "@/lib/firebase";
import { authErrorKey } from "@/lib/auth-errors";
import { useAuthSchemas } from "@/lib/validation";
import { AuthCard } from "./auth-card";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const schemas = useAuthSchemas();
  const [sent, setSent] = useState(false);

  const form = useForm({
    resolver: zodResolver(schemas.forgot),
    defaultValues: { email: "" },
  });

  // Firebase emails a reset link. We always show the same success message,
  // so nobody can use this page to find out which emails have accounts.
  async function onSubmit(values: { email: string }) {
    try {
      await sendPasswordResetEmail(auth, values.email);
      setSent(true);
    } catch (err) {
      const key = authErrorKey(err);
      if (key === "invalidCredential") setSent(true);
      else toast.error(t(`errors.${key}`));
    }
  }

  return (
    <AuthCard
      title={t("forgot.title")}
      description={t("forgot.subtitle")}
      footer={
        <Link href="/login" className="font-medium text-brand-cyan-dark hover:underline">
          {t("forgot.backToLogin")}
        </Link>
      }
    >
      {sent ? (
        <Alert>
          <CheckCircle2 className="text-brand-cyan-dark" />
          <AlertDescription>{t("forgot.sent")}</AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <TextField control={form.control} name="email" label={t("email")} type="email" autoComplete="email" />
            <Button type="submit" className="h-10 w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
              {t("forgot.submit")}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthCard>
  );
}
