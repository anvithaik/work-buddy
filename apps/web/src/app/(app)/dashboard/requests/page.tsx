import { getTranslations } from "next-intl/server";
import { RequestList } from "@/components/requests/request-list";

export async function generateMetadata() {
  const t = await getTranslations("requests");
  return { title: t("myTitle") };
}

// /dashboard/requests — requests I sent (protected by dashboard/layout.tsx).
export default function MyRequestsPage() {
  return <RequestList actor="customer" />;
}
