import { getTranslations } from "next-intl/server";
import { ChatThread } from "@/components/chat/chat-thread";

export async function generateMetadata() {
  const t = await getTranslations("chat");
  return { title: t("messages") };
}

// /messages/<id> — one chat.
export default async function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <ChatThread id={(await params).id} />;
}
