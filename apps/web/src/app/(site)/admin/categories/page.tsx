import { getTranslations } from "next-intl/server";
import { AdminCategories } from "@/components/admin/admin-categories";

export async function generateMetadata() {
  const t = await getTranslations("adminCategories");
  return { title: t("title") };
}

// /admin/categories — protected by admin/layout.tsx (RequireRole "admin").
export default function AdminCategoriesPage() {
  return <AdminCategories />;
}
