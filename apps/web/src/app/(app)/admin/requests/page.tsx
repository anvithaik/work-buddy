import { getTranslations } from "next-intl/server";
import { AdminRequests } from "@/components/admin/admin-requests";

export async function generateMetadata() {
  const t = await getTranslations("adminRequests");
  return { title: t("title") };
}

// /admin/requests — protected by admin/layout.tsx (RequireRole "admin").
export default function AdminRequestsPage() {
  return <AdminRequests />;
}
