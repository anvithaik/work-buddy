import { getTranslations } from "next-intl/server";
import { AccountProfile } from "@/components/account/account-profile";

export async function generateMetadata() {
  const t = await getTranslations("account");
  return { title: t("title") };
}

// /account — the logged-in user's own profile (opened from the sidebar / account menu).
export default function AccountPage() {
  return <AccountProfile />;
}
