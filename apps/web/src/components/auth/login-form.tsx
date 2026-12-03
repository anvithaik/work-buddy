"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInWithEmailAndPassword, signInWithPopup } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { TextField } from "@/components/forms/text-field";
import { auth, googleProvider } from "@/lib/firebase";
import { authErrorKey } from "@/lib/auth-errors";
import { useAuthSchemas } from "@/lib/validation";
import { AuthCard } from "./auth-card";
import { GoogleButton } from "./google-button";

export function LoginForm() {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const schemas = useAuthSchemas();
  const [googleLoading, setGoogleLoading] = useState(false);

  const form = useForm({
    resolver: zodResolver(schemas.login),
    defaultValues: { email: "", password: "" },
  });

  // Only Firebase is called here. After a successful login, AuthProvider notices
  // (onAuthStateChanged), loads the account from our API, and GuestOnly redirects.
  async function onSubmit(values: { email: string; password: string }) {
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password);
    } catch (err) {
      toast.error(t(`errors.${authErrorKey(err)}`));
    }
  }

  async function onGoogle() {
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      toast.error(t(`errors.${authErrorKey(err)}`));
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <AuthCard
      title={t("login.title")}
      description={t("login.subtitle")}
      footer={
        <span>
          {t("login.noAccount")}{" "}
          <Link href="/register" className="font-medium text-brand-cyan-dark hover:underline">
            {t("login.registerLink")}
          </Link>
        </span>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <GoogleButton onClick={onGoogle} loading={googleLoading} />
          <FieldSeparator>{tCommon("or")}</FieldSeparator>
          <TextField control={form.control} name="email" label={t("email")} type="email" autoComplete="email" />
          <TextField
            control={form.control}
            name="password"
            label={t("password")}
            type="password"
            autoComplete="current-password"
          />
          <div className="-mt-2 text-right text-sm">
            <Link href="/forgot-password" className="text-brand-cyan-dark hover:underline">
              {t("login.forgot")}
            </Link>
          </div>
          <Button type="submit" className="h-10 w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
            {t("login.submit")}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}
