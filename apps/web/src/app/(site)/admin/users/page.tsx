import { getTranslations } from "next-intl/server";
import { AdminUsers } from "@/components/admin/admin-users";

export async function generateMetadata() {
  const t = await getTranslations("adminUsers");
  return { title: t("title") };
}

// /admin/users — protected by admin/layout.tsx (RequireRole "admin").
export default function AdminUsersPage() {
  return <AdminUsers />;
}
