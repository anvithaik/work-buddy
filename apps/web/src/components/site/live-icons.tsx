"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Bell, CheckCheck, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import type { NotificationType } from "@workbuddy/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { formatMoment } from "@/lib/schedule-format";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useRealtimeEvent } from "@/providers/realtime-provider";

export interface AppNotification {
  _id: string;
  type: NotificationType;
  data?: Record<string, string>; // e.g. { name, reason }
  link?: string;
  read: boolean;
  createdAt: string;
}

// Notifications are stored as TYPE + data, so they can be shown in English or Malayalam.
export function useNotificationText() {
  const t = useTranslations("notifications");
  return useCallback(
    (n: AppNotification) => {
      const data = n.data ?? {};
      // Rejected automatically because another customer got the slot.
      if (n.type === "request_rejected" && data.reason === "slot_taken")
        return t("slotTaken");
      // The other person's account was suspended by an admin → their requests were cancelled.
      if (data.reason === "account_suspended")
        return t("accountSuspended", { name: data.name ?? t("someone") });
      // "name" = who did it (older notifications may only have customerName, or nothing).
      const text = t(`types.${n.type}`, {
        name: data.name ?? data.customerName ?? t("someone"),
        rating: data.rating ?? "",
      });
      return data.reason
        ? `${text} ${t("reason", { reason: data.reason })}`
        : text;
    },
    [t],
  );
}

// Small red number on an icon ("9+" when more than 9).
function CountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-semibold text-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

// 🔔 + 💬 in the navbar — only for logged-in users (admins have no chats → bell only).
export function LiveIcons() {
  const { status, user } = useAuth();
  if (status !== "ready" || !user) return null;
  return (
    <>
      {!user.roles.includes("admin") && <MessagesIcon />}
      <NotificationBell />
    </>
  );
}

// 💬 with the number of unread chat messages; updates live.
function MessagesIcon() {
  const t = useTranslations("chat");
  const [count, setCount] = useState(0);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ count: number }>("/conversations/unread-count")
      .then(({ data }) => !cancelled && setCount(data.count))
      .catch((err: unknown) =>
        console.error("[chat] Could not load unread count:", err),
      );
    return () => {
      cancelled = true;
    };
  }, [reload]);

  // A new message or a "seen" anywhere → ask the server for the new total.
  const refresh = () => setReload((n) => n + 1);
  useRealtimeEvent("message", refresh);
  useRealtimeEvent("read", refresh);

  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={t("messages")}
    >
      <Link href="/messages" title={t("messages")}>
        <MessageCircle />
        <CountBadge count={count} />
      </Link>
    </Button>
  );
}

// 🔔 latest notifications; a new one pops up live (toast) and adds to the count.
function NotificationBell() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const text = useNotificationText();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ items: AppNotification[]; unread: number }>("/notifications")
      .then(({ data }) => {
        if (cancelled) return;
        setItems(data.items);
        setUnread(data.unread);
      })
      .catch((err: unknown) =>
        console.error("[notifications] Could not load:", err),
      );
    return () => {
      cancelled = true;
    };
  }, []);

  const open = useCallback(
    (n: AppNotification) => {
      if (!n.read) {
        setItems((list) =>
          list.map((x) => (x._id === n._id ? { ...x, read: true } : x)),
        );
        setUnread((c) => Math.max(0, c - 1));
        api
          .patch(`/notifications/${n._id}/read`)
          .catch((err: unknown) =>
            console.error("[notifications] Mark read failed:", err),
          );
      }
      if (n.link && n.link !== pathname) router.push(n.link);
    },
    [pathname, router],
  );

  useRealtimeEvent<AppNotification>("notification", (n) => {
    setItems((list) =>
      [n, ...list.filter((x) => x._id !== n._id)].slice(0, 20),
    );
    setUnread((c) => c + 1);
    toast(
      text(n),
      n.link
        ? { action: { label: t("open"), onClick: () => open(n) } }
        : undefined,
    );
  });

  async function markAll() {
    setItems((list) => list.map((x) => ({ ...x, read: true })));
    setUnread(0);
    try {
      await api.patch("/notifications/read-all");
    } catch (err) {
      console.error("[notifications] Mark all read failed:", err);
      toast.error(t("error"));
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={t("title")}
          title={t("title")}
        >
          <Bell />
          <CountBadge count={unread} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          {t("title")}
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void markAll()}
              className="flex items-center gap-1 text-xs font-normal text-brand-cyan-dark hover:underline"
            >
              <CheckCheck className="size-3.5" />
              {t("markAll")}
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {items.map((n) => (
              <DropdownMenuItem
                key={n._id}
                onSelect={() => open(n)}
                className="flex items-start gap-2 py-2"
              >
                <span
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    n.read ? "bg-transparent" : "bg-brand-cyan",
                  )}
                />
                <span className="flex flex-col gap-0.5">
                  <span
                    className={cn(
                      "text-sm whitespace-normal",
                      !n.read && "font-medium",
                    )}
                  >
                    {text(n)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatMoment(n.createdAt, locale)}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
