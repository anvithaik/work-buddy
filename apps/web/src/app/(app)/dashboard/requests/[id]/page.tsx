import { getTranslations } from "next-intl/server";
import { RequestDetail } from "@/components/requests/request-detail";

export async function generateMetadata() {
  const t = await getTranslations("requests");
  return { title: t("title") };
}

// /dashboard/requests/<id> — one request I sent.
export default async function MyRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <RequestDetail id={(await params).id} side="customer" />;
}
