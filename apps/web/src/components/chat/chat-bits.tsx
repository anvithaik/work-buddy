"use client";

import { useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import type { Conversation } from "@/lib/chat-types";
import { thumbnail } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useFavorites } from "@/providers/favorites-provider";

// Round photo, or the first letter of the name when there is no photo.
export function ChatAvatar({
  name,
  photoUrl,
  size = 40,
}: {
  name: string;
  photoUrl?: string;
  size?: number;
}) {
  if (photoUrl)
    return (
      <Image
        src={thumbnail(photoUrl, size * 2)}
        alt={name}
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-brand-indigo/10 font-semibold text-brand-indigo"
      style={{ width: size, height: size }}
    >
      {name.slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

// "Chat" button.
// - workerId: on a worker's profile (customer → worker, any time).
// - requestId: on a request page (either side; the API checks you are in that request).
// Opens the ONE chat for this customer + worker (created the first time).
// Hidden for admins and on your own profile. Logged out → login, then back here.
export function ChatButton({
  workerId,
  requestId,
  className,
}: {
  workerId?: string;
  requestId?: string;
  className?: string;
}) {
  const t = useTranslations("chat");
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();
  const { isOwn } = useFavorites();
  const [busy, setBusy] = useState(false);

  if (user?.roles.includes("admin")) return null;
  if (workerId && isOwn(workerId)) return null;

  async function start() {
    if (status !== "ready") {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBusy(true);
    try {
      const { data } = requestId
        ? await api.post<Conversation>(
            `/conversations/from-request/${encodeURIComponent(requestId)}`,
          )
        : await api.post<Conversation>("/conversations", { workerId });
      router.push(`/messages/${data._id}`);
    } catch (err) {
      console.error("[chat] Could not open the chat:", err);
      toast.error(err instanceof ApiError ? err.message : t("openError"));
      setBusy(false);
    }
  }

  return (
    <Button
      variant="outline"
      disabled={busy}
      className={cn("self-start", className)}
      onClick={() => void start()}
    >
      <MessageCircle />
      {busy ? t("opening") : t("chat")}
    </Button>
  );
}
