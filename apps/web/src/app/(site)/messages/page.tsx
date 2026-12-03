import { getTranslations } from "next-intl/server";
import { ConversationList } from "@/components/chat/conversation-list";

export async function generateMetadata() {
  const t = await getTranslations("chat");
  return { title: t("messages") };
}

// /messages — all my chats (protected by messages/layout.tsx).
export default function MessagesPage() {
  return <ConversationList />;
}
