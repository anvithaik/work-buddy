import { getTranslations } from "next-intl/server";
import { AdminReports } from "@/components/admin/admin-reports";

export async function generateMetadata() {
  const t = await getTranslations("adminReports");
  return { title: t("title") };
}

// /admin/reports — protected by admin/layout.tsx (RequireRole "admin").
export default function AdminReportsPage() {
  return <AdminReports />;
}
