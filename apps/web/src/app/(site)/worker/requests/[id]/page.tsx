import { getTranslations } from "next-intl/server";
import { RequestDetail } from "@/components/requests/request-detail";

export async function generateMetadata() {
  const t = await getTranslations("requests");
  return { title: t("title") };
}

// /worker/requests/<id> — one request a customer sent me.
export default async function IncomingRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <RequestDetail id={(await params).id} side="worker" />;
}
