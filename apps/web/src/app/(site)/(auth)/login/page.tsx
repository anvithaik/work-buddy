import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { GuestOnly } from "@/components/auth/guards";
import { LoginForm } from "@/components/auth/login-form";
import { PageLoader } from "@/components/auth/page-loader";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("login") };
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <GuestOnly>
        <LoginForm />
      </GuestOnly>
    </Suspense>
  );
}
