import { getTranslations } from "next-intl/server";
import { CompleteProfileForm } from "@/components/auth/complete-profile-form";

export async function generateMetadata() {
  const t = await getTranslations("auth.complete");
  return { title: t("title") };
}

export default function CompleteProfilePage() {
  return <CompleteProfileForm />;
}
