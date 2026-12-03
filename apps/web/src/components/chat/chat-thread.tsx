"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CircleOff,
  ImagePlus,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CHAT_LIMITS, type UploadedImage } from "@workbuddy/shared";
import { PageLoader } from "@/components/auth/page-loader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type {
  ChatMessage,
  Conversation,
  MessagePage,
  ReadEvent,
} from "@/lib/chat-types";
import { formatMoment } from "@/lib/schedule-format";
import { thumbnail, uploadImage, UploadError } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useRealtimeEvent } from "@/providers/realtime-provider";
import { ChatAvatar } from "./chat-bits";

// Add messages to the list, skipping any we already have
// (my own message arrives twice: as the REST answer AND as the live event).
function addNew(list: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const known = new Set(list.map((m) => m._id));
  return [...list, ...incoming.filter((m) => !known.has(m._id))];
}

// /messages/<id> — one chat. Sending goes through the REST API; new messages
// and "seen" ticks arrive live through Socket.IO.
export function ChatThread({ id }: { id: string }) {
  const t = useTranslations("chat");
  const tCommon = useTranslations("common");
  const { user } = useAuth();
  const myId = user?._id;
  const [chat, setChat] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const scroller = useRef<HTMLDivElement>(null);
  const heightBeforeOlder = useRef<number | null>(null);

  // I'm looking at the chat → the other person's messages are now "seen".
  const markRead = useCallback(() => {
    api
      .patch(`/conversations/${encodeURIComponent(id)}/read`)
      .catch((err: unknown) => console.error("[chat] Mark read failed:", err));
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    const path = `/conversations/${encodeURIComponent(id)}`;
    Promise.all([
      api.get<Conversation>(path),
      api.get<MessagePage>(`${path}/messages`),
    ])
      .then(([c, page]) => {
        if (cancelled) return;
        setChat(c.data);
        setMessages(page.data.items);
        setHasMore(page.data.hasMore);
        markRead();
      })
      .catch((err: unknown) => {
        console.error("[chat] Could not load the chat:", err);
        if (!cancelled)
          setError(
            err instanceof ApiError && err.status === 404
              ? t("notFound")
              : t("loadError"),
          );
      });
    return () => {
      cancelled = true;
    };
  }, [id, retry, markRead, t]);

  // Live: a new message in THIS chat.
  useRealtimeEvent<ChatMessage>("message", (m) => {
    if (m.conversationId !== id) return;
    setMessages((list) => addNew(list, [m]));
    if (m.senderId !== myId) markRead();
  });

  // Live: the other person opened the chat → my messages get ✓✓.
  useRealtimeEvent<ReadEvent>("read", (e) => {
    if (e.conversationId !== id || e.readerId === myId) return;
    setMessages((list) =>
      list.map((m) =>
        m.senderId === myId && !m.readAt ? { ...m, readAt: e.readAt } : m,
      ),
    );
  });

  // Keep the view at the bottom when a new message arrives;
  // after "Load older", keep the same message in view instead.
  const lastId = messages.at(-1)?._id;
  const firstId = messages[0]?._id;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (heightBeforeOlder.current !== null) {
      el.scrollTop = el.scrollHeight - heightBeforeOlder.current;
      heightBeforeOlder.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [lastId, firstId]);

  async function loadOlder() {
    if (!firstId) return;
    setLoadingOlder(true);
    try {
      const { data } = await api.get<MessagePage>(
        `/conversations/${encodeURIComponent(id)}/messages`,
        { params: { before: firstId } },
      );
      heightBeforeOlder.current = scroller.current?.scrollHeight ?? null;
      setMessages((list) => addNew(data.items, list));
      setHasMore(data.hasMore);
    } catch (err) {
      console.error("[chat] Could not load older messages:", err);
      toast.error(t("loadError"));
    } finally {
      setLoadingOlder(false);
    }
  }

  const back = (
    <Button asChild variant="ghost" className="self-start">
      <Link href="/messages">
        <ArrowLeft />
        {t("backToChats")}
      </Link>
    </Button>
  );

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
        {back}
        <Alert variant="destructive">
          <AlertDescription>
            {error}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setError(null);
                setRetry((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  if (!chat) return <PageLoader />;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      {back}

      {/* Who I'm talking to */}
      <div className="flex items-center gap-3 rounded-xl border p-3">
        <ChatAvatar
          name={chat.other.name}
          photoUrl={chat.other.photoUrl}
          size={44}
        />
        <div className="flex flex-col">
          <span className="font-semibold">{chat.other.name}</span>
          {chat.other.workerId ? (
            <Link
              href={`/workers/${chat.other.workerId}`}
              className="text-sm text-brand-indigo underline"
            >
              {t("viewProfile")}
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">
              {t("customerLabel")}
            </span>
          )}
        </div>
      </div>

      {chat.other.availability === "offline" && (
        <Alert>
          <CircleOff />
          <AlertDescription>{t("offlineNote")}</AlertDescription>
        </Alert>
      )}

      {/* Messages */}
      <div
        ref={scroller}
        className="flex h-[55vh] flex-col gap-2 overflow-y-auto rounded-xl border bg-muted/30 p-3"
      >
        {hasMore && (
          <Button
            variant="ghost"
            size="sm"
            className="self-center"
            disabled={loadingOlder}
            onClick={() => void loadOlder()}
          >
            {loadingOlder ? t("loading") : t("loadOlder")}
          </Button>
        )}
        {messages.length === 0 ? (
          <p className="m-auto text-sm text-muted-foreground">
            {t("noMessages")}
          </p>
        ) : (
          messages.map((m) => (
            <MessageBubble key={m._id} message={m} mine={m.senderId === myId} />
          ))
        )}
      </div>

      <Composer
        conversationId={id}
        onSent={(m) => setMessages((list) => addNew(list, [m]))}
      />
    </div>
  );
}

function MessageBubble({
  message,
  mine,
}: {
  message: ChatMessage;
  mine: boolean;
}) {
  const t = useTranslations("chat");
  const locale = useLocale();
  return (
    <div
      className={cn(
        "flex max-w-[80%] flex-col gap-1 rounded-2xl px-3 py-2 text-sm shadow-sm",
        mine
          ? "self-end rounded-br-sm bg-brand-indigo text-white"
          : "self-start rounded-bl-sm bg-background",
      )}
    >
      {message.image && (
        <a href={message.image.url} target="_blank" rel="noreferrer">
          <Image
            src={thumbnail(message.image.url, 600)}
            alt={t("photo")}
            width={300}
            height={300}
            className="h-auto max-h-72 w-auto rounded-lg object-contain"
          />
        </a>
      )}
      {message.text && (
        <p className="break-words whitespace-pre-wrap">{message.text}</p>
      )}
      <span
        className={cn(
          "flex items-center gap-1 self-end text-[11px]",
          mine ? "text-white/70" : "text-muted-foreground",
        )}
      >
        {formatMoment(message.createdAt, locale)}
        {mine &&
          (message.readAt ? (
            <CheckCheck
              className="size-3.5 text-brand-coral"
              aria-label={t("seen")}
            />
          ) : (
            <Check className="size-3.5" aria-label={t("sent")} />
          ))}
      </span>
    </div>
  );
}

// Type a message and/or add ONE photo. Enter = send, Shift+Enter = new line.
function Composer({
  conversationId,
  onSent,
}: {
  conversationId: string;
  onSent: (m: ChatMessage) => void;
}) {
  const t = useTranslations("chat");
  const tUpload = useTranslations("worker.uploadErrors");
  const [text, setText] = useState("");
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const canSend =
    !sending && !uploading && (text.trim().length > 0 || image !== null);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      setImage(await uploadImage(file, "chat"));
    } catch (err) {
      console.error("[chat] Photo upload failed:", err);
      toast.error(tUpload(err instanceof UploadError ? err.reason : "failed"));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function send() {
    if (!canSend) return;
    setSending(true);
    try {
      const { data } = await api.post<ChatMessage>(
        `/conversations/${encodeURIComponent(conversationId)}/messages`,
        { text: text.trim() || undefined, image: image ?? undefined },
      );
      onSent(data);
      setText("");
      setImage(null);
    } catch (err) {
      console.error("[chat] Send failed:", err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : t("sendError"),
      );
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: still typing a Malayalam letter with an input tool → don't send yet.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border p-3">
      {(image || uploading) && (
        <div className="relative self-start">
          {image ? (
            <>
              <Image
                src={thumbnail(image.url, 200)}
                alt={t("photo")}
                width={96}
                height={96}
                className="size-24 rounded-lg object-cover"
              />
              <button
                type="button"
                onClick={() => setImage(null)}
                aria-label={t("removePhoto")}
                className="absolute -top-2 -right-2 rounded-full bg-background p-0.5 shadow"
              >
                <X className="size-4" />
              </button>
            </>
          ) : (
            <span className="flex size-24 items-center justify-center rounded-lg bg-muted">
              <Loader2 className="size-5 animate-spin text-brand-indigo" />
            </span>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => void pickPhoto(e.target.files?.[0])}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={uploading || sending || image !== null}
          onClick={() => fileInput.current?.click()}
          aria-label={t("addPhoto")}
          title={t("addPhoto")}
        >
          <ImagePlus />
        </Button>
        <Textarea
          rows={1}
          value={text}
          maxLength={CHAT_LIMITS.textMax}
          placeholder={t("placeholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-40 min-h-10 flex-1 resize-none"
        />
        <Button
          type="button"
          size="icon"
          disabled={!canSend}
          onClick={() => void send()}
          aria-label={t("send")}
          title={t("send")}
          className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
        >
          {sending ? <Loader2 className="animate-spin" /> : <Send />}
        </Button>
      </div>
      {text.length > CHAT_LIMITS.textMax * 0.9 && (
        <p className="self-end text-xs text-muted-foreground">
          {text.length}/{CHAT_LIMITS.textMax}
        </p>
      )}
    </div>
  );
}
