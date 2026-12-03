"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { TextField } from "@/components/forms/text-field";
import { auth, googleProvider } from "@/lib/firebase";
import { authErrorKey } from "@/lib/auth-errors";
import { clearPendingRegistration, savePendingRegistration } from "@/lib/pending-registration";
import { useAuthSchemas } from "@/lib/validation";
import { AuthCard } from "./auth-card";
import { GoogleButton } from "./google-button";

export function RegisterForm() {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const schemas = useAuthSchemas();
  const router = useRouter();
  const [googleLoading, setGoogleLoading] = useState(false);

  const form = useForm({
    resolver: zodResolver(schemas.register),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  // Email sign-up:
  // 1. remember name/phone in the browser (the account is created after verification)
  // 2. create the Firebase account and set its display name
  // 3. send the verification email, then show the "verify your email" page
  async function onSubmit(values: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) {
    savePendingRegistration({ name: values.name, phone: values.phone || undefined });
    try {
      const { user } = await createUserWithEmailAndPassword(auth, values.email, values.password);
      await updateProfile(user, { displayName: values.name });
      await sendEmailVerification(user);
      router.push("/verify-email");
    } catch (err) {
      clearPendingRegistration();
      toast.error(t(`errors.${authErrorKey(err)}`));
    }
  }

  // Google sign-up: the name comes from the Google account (phone is used if typed).
  async function onGoogle() {
    if (!(await form.trigger("phone"))) return; // a typed phone must be valid (error shows under the field)
    const { phone } = form.getValues();
    savePendingRegistration({ phone: phone || undefined });
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // AuthProvider now creates the account (as a customer).
    } catch (err) {
      clearPendingRegistration();
      toast.error(t(`errors.${authErrorKey(err)}`));
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <AuthCard
      title={t("register.title")}
      description={t("register.subtitle")}
      footer={
        <span>
          {t("register.haveAccount")}{" "}
          <Link href="/login" className="font-medium text-brand-cyan-dark hover:underline">
            {t("register.loginLink")}
          </Link>
        </span>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <GoogleButton onClick={onGoogle} loading={googleLoading} />
          <FieldSeparator>{tCommon("or")}</FieldSeparator>
          <TextField control={form.control} name="name" label={t("register.name")} autoComplete="name" />
          <TextField control={form.control} name="email" label={t("email")} type="email" autoComplete="email" />
          <TextField
            control={form.control}
            name="phone"
            label={t("register.phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            description={t("register.phoneHint")}
          />
          <TextField
            control={form.control}
            name="password"
            label={t("password")}
            type="password"
            autoComplete="new-password"
          />
          <TextField
            control={form.control}
            name="confirmPassword"
            label={t("register.confirmPassword")}
            type="password"
            autoComplete="new-password"
          />
          <Button type="submit" className="h-10 w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
            {t("register.submit")}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}
