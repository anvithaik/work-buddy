import { getTranslations } from "next-intl/server";
import { WorkerApplications } from "@/components/admin/worker-applications";

export async function generateMetadata() {
  const t = await getTranslations("admin");
  return { title: t("listTitle") };
}

// /admin/workers — protected by admin/layout.tsx (RequireRole "admin").
export default function AdminWorkersPage() {
  return <WorkerApplications />;
}
