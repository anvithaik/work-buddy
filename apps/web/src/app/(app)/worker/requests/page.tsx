import { getTranslations } from "next-intl/server";
import { RequestList } from "@/components/requests/request-list";

export async function generateMetadata() {
  const t = await getTranslations("requests");
  return { title: t("incomingTitle") };
}

// /worker/requests — requests customers sent me (protected by worker/layout.tsx).
export default function IncomingRequestsPage() {
  return <RequestList actor="worker" />;
}
