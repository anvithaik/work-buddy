import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { GuestOnly } from "@/components/auth/guards";
import { PageLoader } from "@/components/auth/page-loader";
import { RegisterForm } from "@/components/auth/register-form";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("register") };
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <GuestOnly>
        <RegisterForm />
      </GuestOnly>
    </Suspense>
  );
}
