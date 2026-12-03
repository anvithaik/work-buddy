import { getTranslations } from "next-intl/server";
import { VerifyEmail } from "@/components/auth/verify-email";

export async function generateMetadata() {
  const t = await getTranslations("auth.verify");
  return { title: t("title") };
}

export default function VerifyEmailPage() {
  return <VerifyEmail />;
}
