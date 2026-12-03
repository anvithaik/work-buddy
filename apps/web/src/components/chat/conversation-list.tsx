"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { PageLoader } from "@/components/auth/page-loader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Conversation } from "@/lib/chat-types";
import { formatMoment } from "@/lib/schedule-format";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useRealtimeEvent } from "@/providers/realtime-provider";
import { ChatAvatar } from "./chat-bits";

// /messages — all my chats (as a customer AND as a worker), newest first.
export function ConversationList() {
  const t = useTranslations("chat");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { user } = useAuth();
  const [chats, setChats] = useState<Conversation[] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<Conversation[]>("/conversations")
      .then(({ data }) => {
        if (cancelled) return;
        setChats(data);
        setError(false);
      })
      .catch((err: unknown) => {
        console.error("[chat] Could not load chats:", err);
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  // New message or "seen" → reload the list (order, preview and counts change).
  const refresh = () => setReload((n) => n + 1);
  useRealtimeEvent("message", refresh);
  useRealtimeEvent("read", refresh);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="flex items-center gap-2 text-2xl font-semibold text-brand-navy">
        <MessageCircle className="text-brand-cyan-dark" />
        {t("messages")}
      </h1>

      {error && !chats ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t("loadError")}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={refresh}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !chats ? (
        <PageLoader />
      ) : chats.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <p className="text-muted-foreground">{t("empty")}</p>
          <Button asChild variant="outline">
            <Link href="/workers">{t("findWorkers")}</Link>
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {chats.map((c) => {
            const last = c.lastMessage;
            const mine = last?.senderId === user?._id;
            const preview = last?.text ?? (last?.hasImage ? t("photo") : "");
            return (
              <li key={c._id}>
                <Link
                  href={`/messages/${c._id}`}
                  className="flex items-center gap-3 p-4 hover:bg-muted/50"
                >
                  <ChatAvatar name={c.other.name} photoUrl={c.other.photoUrl} />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "truncate",
                          c.unread > 0 ? "font-semibold" : "font-medium",
                        )}
                      >
                        {c.other.name}
                      </span>
                      {c.me === "worker" && (
                        <Badge variant="secondary">{t("customerLabel")}</Badge>
                      )}
                    </div>
                    <span className="truncate text-sm text-muted-foreground">
                      {mine && `${t("you")}: `}
                      {last?.hasImage && last.text && "📷 "}
                      {preview}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {last && (
                      <span className="text-xs text-muted-foreground">
                        {formatMoment(last.at, locale)}
                      </span>
                    )}
                    {c.unread > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-cyan px-1.5 text-xs font-semibold text-brand-navy">
                        {c.unread}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
