import { getTranslations } from "next-intl/server";
import { Assistant } from "@/components/assistant/assistant";

export async function generateMetadata() {
  const t = await getTranslations("assistant");
  return { title: t("title") };
}

// /assistant — the AI Assistant (protected by assistant/layout.tsx).
export default function AssistantPage() {
  return <Assistant />;
}
