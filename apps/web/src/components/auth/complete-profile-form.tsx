"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { TextField } from "@/components/forms/text-field";
import { useAuth } from "@/providers/auth-provider";
import { ApiError } from "@/lib/api";
import { authErrorKey } from "@/lib/auth-errors";
import { homePath } from "@/lib/types";
import { useAuthSchemas } from "@/lib/validation";
import { AuthCard } from "./auth-card";
import { PageLoader } from "./page-loader";

// Shown when someone logged in with Firebase (usually Google, from the login page)
// but we could not create the account automatically (e.g. no name): confirm name/phone.
export function CompleteProfileForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const schemas = useAuthSchemas();
  const { status, firebaseUser, user, completeProfile } = useAuth();

  const form = useForm({
    resolver: zodResolver(schemas.completeProfile),
    defaultValues: {
      name: firebaseUser?.displayName ?? "",
      phone: "",
    },
  });

  useEffect(() => {
    if (status === "signed-out") router.replace("/login");
    else if (status === "unverified") router.replace("/verify-email");
    else if (status === "ready" && user) router.replace(homePath(user));
  }, [status, user, router]);

  // Fill in the Google name once Firebase has loaded the user.
  useEffect(() => {
    if (firebaseUser?.displayName && !form.getValues("name")) {
      form.setValue("name", firebaseUser.displayName);
    }
  }, [firebaseUser, form]);

  if (status !== "needs-profile") return <PageLoader />;

  async function onSubmit(values: { name: string; phone: string }) {
    try {
      await completeProfile({ name: values.name, phone: values.phone || undefined });
      toast.success(t("welcome", { name: values.name }));
    } catch (err) {
      // Backend validation errors arrive as a readable message; show it as-is.
      if (err instanceof ApiError && !err.isNetworkError && err.errors?.length) {
        toast.error(err.errors.join("\n"));
      } else {
        toast.error(t(`errors.${authErrorKey(err)}`));
      }
    }
  }

  return (
    <AuthCard title={t("complete.title")} description={t("complete.subtitle")}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <TextField control={form.control} name="name" label={t("register.name")} autoComplete="name" />
          <TextField
            control={form.control}
            name="phone"
            label={t("register.phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            description={t("register.phoneHint")}
          />
          <Button type="submit" className="h-10 w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
            {t("complete.submit")}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}
