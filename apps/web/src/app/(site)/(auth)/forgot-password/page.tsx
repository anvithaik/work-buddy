import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { GuestOnly } from "@/components/auth/guards";
import { PageLoader } from "@/components/auth/page-loader";

export async function generateMetadata() {
  const t = await getTranslations("auth.forgot");
  return { title: t("title") };
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <GuestOnly>
        <ForgotPasswordForm />
      </GuestOnly>
    </Suspense>
  );
}
