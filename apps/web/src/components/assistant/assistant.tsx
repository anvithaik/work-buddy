"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import {
  Bot,
  History,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { AI_LIMITS, API_ERROR_CODES, type Locale } from "@workbuddy/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { AiChat, AiChatMessage, AiChatSummary } from "@/lib/ai-types";
import {
  useRecognitionSupported,
  useSpeaker,
  useVoiceInput,
} from "@/lib/speech";
import { cn } from "@/lib/utils";
import { AiWorkerCard } from "./ai-worker-card";

const AUTO_SPEAK_KEY = "workbuddy.ai.autoSpeak";

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError
    ? (err.errors?.join("\n") ?? err.message)
    : fallback;
}

// /assistant — ChatGPT-style AI Assistant (logged-in users only).
// Left: chat history + New chat (a slide-in panel on phones). Right: the conversation.
export function Assistant() {
  const t = useTranslations("assistant");
  const locale = useLocale() as Locale;
  const [chats, setChats] = useState<AiChatSummary[] | null>(null);
  const [chatsFailed, setChatsFailed] = useState(false);
  const [chat, setChat] = useState<AiChat | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null); // my message while waiting
  const [historyOpen, setHistoryOpen] = useState(false);
  const speaker = useSpeaker();
  const [autoSpeak, setAutoSpeak] = useState(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem(AUTO_SPEAK_KEY) === "1",
  );
  const [noVoiceNote, setNoVoiceNote] = useState<Locale | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // History list.
  const loadChats = useCallback(() => {
    api
      .get<AiChatSummary[]>("/ai/chats")
      .then(({ data }) => {
        setChats(data);
        setChatsFailed(false);
      })
      .catch((err: unknown) => {
        console.error("[assistant] Could not load chats:", err);
        setChatsFailed(true);
      });
  }, []);
  useEffect(loadChats, [loadChats]);

  // Keep the newest message in view.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat?.messages.length, pending]);

  const say = useCallback(
    (m: AiChatMessage) => {
      if (speaker.speakingId === m._id) {
        speaker.stop();
        return;
      }
      if (!speaker.speak(m._id, m.text, m.lang)) setNoVoiceNote(m.lang);
    },
    [speaker],
  );

  function openChat(id: string) {
    setHistoryOpen(false);
    if (chat?._id === id) return;
    speaker.stop();
    setOpeningId(id);
    api
      .get<AiChat>(`/ai/chats/${id}`)
      .then(({ data }) => setChat(data))
      .catch((err: unknown) => {
        console.error("[assistant] Could not open chat:", err);
        toast.error(errorText(err, t("openError")));
        if (err instanceof ApiError && err.status === 404) loadChats();
      })
      .finally(() => setOpeningId(null));
  }

  function newChat() {
    setHistoryOpen(false);
    speaker.stop();
    setChat(null);
  }

  async function deleteChat(id: string) {
    if (!window.confirm(t("deleteConfirm"))) return;
    try {
      await api.delete(`/ai/chats/${id}`);
      setChats((list) => list?.filter((c) => c._id !== id) ?? null);
      if (chat?._id === id) setChat(null);
      toast.success(t("deleted"));
    } catch (err) {
      console.error("[assistant] Delete failed:", err);
      toast.error(errorText(err, t("deleteError")));
    }
  }

  // Send one message. Returns false on failure (the composer keeps the text).
  async function send(text: string): Promise<boolean> {
    speaker.stop();
    setPending(text);
    try {
      const { data } = await api.post<AiChat>(
        "/ai/message",
        { chatId: chat?._id, text, locale },
        { timeout: 60_000 }, // Gemini + search can take a few seconds
      );
      setChat(data);
      setChats((list) => [
        { _id: data._id, title: data.title, updatedAt: data.updatedAt },
        ...(list ?? []).filter((c) => c._id !== data._id),
      ]);
      const reply = data.messages.at(-1);
      if (
        autoSpeak &&
        reply?.role === "assistant" &&
        !speaker.speak(reply._id, reply.text, reply.lang)
      )
        setNoVoiceNote(reply.lang);
      return true;
    } catch (err) {
      console.error("[assistant] Send failed:", err);
      if (
        err instanceof ApiError &&
        err.code === API_ERROR_CODES.AI_CHAT_FULL
      ) {
        toast.error(t("chatFull"), {
          action: { label: t("newChat"), onClick: newChat },
        });
      } else {
        toast.error(errorText(err, t("sendError")));
      }
      return false;
    } finally {
      setPending(null);
    }
  }

  function toggleAutoSpeak() {
    const next = !autoSpeak;
    setAutoSpeak(next);
    localStorage.setItem(AUTO_SPEAK_KEY, next ? "1" : "0");
    if (!next) speaker.stop();
  }

  const history = (
    <ChatHistory
      chats={chats}
      failed={chatsFailed}
      activeId={chat?._id ?? null}
      openingId={openingId}
      onRetry={loadChats}
      onOpen={openChat}
      onNew={newChat}
      onDelete={(id) => void deleteChat(id)}
    />
  );

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] w-full max-w-6xl gap-4 px-2 py-3 sm:px-4">
      {/* History: a sidebar on large screens */}
      <aside className="hidden w-64 shrink-0 flex-col rounded-xl border bg-card xl:flex">
        {history}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col rounded-xl border bg-card">
        {/* Top bar */}
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="xl:hidden"
                aria-label={t("history")}
              >
                <History />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetHeader className="sr-only">
                <SheetTitle>{t("history")}</SheetTitle>
              </SheetHeader>
              {history}
            </SheetContent>
          </Sheet>
          <Bot className="size-5 text-brand-indigo" />
          <h1 className="min-w-0 flex-1 truncate font-semibold">
            {chat?.title ?? t("title")}
          </h1>
          {speaker.supported && (
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={autoSpeak}
              onClick={toggleAutoSpeak}
              title={t("autoSpeakHint")}
            >
              {autoSpeak ? <Volume2 /> : <VolumeX />}
              <span className="hidden sm:inline">
                {autoSpeak ? t("autoSpeakOn") : t("autoSpeakOff")}
              </span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={newChat}
            className="xl:hidden"
          >
            <Plus />
            {t("newChat")}
          </Button>
        </div>

        {/* Messages */}
        <div
          className="flex-1 overflow-y-auto px-3 py-4 sm:px-5"
          aria-live="polite"
        >
          {!chat && !pending ? (
            <Welcome onPick={(text) => void send(text)} />
          ) : (
            <ul className="flex flex-col gap-4">
              {chat?.messages.map((m) => (
                <MessageBubble
                  key={m._id}
                  message={m}
                  speaking={speaker.speakingId === m._id}
                  canSpeak={speaker.supported}
                  onSpeak={() => say(m)}
                />
              ))}
              {pending && (
                <>
                  <li className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-brand-indigo px-4 py-2 whitespace-pre-line text-white">
                    {pending}
                  </li>
                  <li className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {t("thinking")}
                  </li>
                </>
              )}
            </ul>
          )}
          <div ref={bottomRef} />
        </div>

        {noVoiceNote && (
          <Alert className="mx-3 mb-2 w-auto">
            <VolumeX />
            <AlertDescription className="flex flex-wrap items-center gap-2">
              {t(noVoiceNote === "ml" ? "noMalayalamVoice" : "noVoice")}
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => setNoVoiceNote(null)}
              >
                {t("dismiss")}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <Composer busy={pending !== null} onSend={send} />
      </section>
    </div>
  );
}

// ---------------- History ----------------

function ChatHistory({
  chats,
  failed,
  activeId,
  openingId,
  onRetry,
  onOpen,
  onNew,
  onDelete,
}: {
  chats: AiChatSummary[] | null;
  failed: boolean;
  activeId: string | null;
  openingId: string | null;
  onRetry: () => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  const t = useTranslations("assistant");
  const format = useFormatter();
  // "5 minutes ago" needs the current time; refresh it every minute.
  const now = useNow({ updateInterval: 60_000 });
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <Button
        onClick={onNew}
        className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
      >
        <Plus />
        {t("newChat")}
      </Button>
      <p className="px-1 pt-2 text-xs font-medium text-muted-foreground uppercase">
        {t("history")}
      </p>
      <div className="flex-1 overflow-y-auto">
        {failed ? (
          <div className="flex flex-col items-start gap-2 px-1 text-sm">
            <p className="text-destructive">{t("historyError")}</p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              {t("retry")}
            </Button>
          </div>
        ) : chats === null ? (
          <Loader2 className="mx-auto mt-4 size-5 animate-spin text-muted-foreground" />
        ) : chats.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("noHistory")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {chats.map((c) => (
              <li key={c._id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpen(c._id)}
                  className={cn(
                    "flex min-w-0 flex-1 flex-col rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted",
                    activeId === c._id && "bg-muted font-medium",
                  )}
                >
                  <span className="truncate">{c.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {openingId === c._id
                      ? t("opening")
                      : format.relativeTime(new Date(c.updatedAt), now)}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground opacity-100 hover:text-destructive lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  aria-label={t("delete")}
                  title={t("delete")}
                  onClick={() => onDelete(c._id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="px-1 text-xs text-muted-foreground">
        {t("historyLimit", { max: AI_LIMITS.chatsPerUser })}
      </p>
    </div>
  );
}

// ---------------- Messages ----------------

function MessageBubble({
  message: m,
  speaking,
  canSpeak,
  onSpeak,
}: {
  message: AiChatMessage;
  speaking: boolean;
  canSpeak: boolean;
  onSpeak: () => void;
}) {
  const t = useTranslations("assistant");
  if (m.role === "user")
    return (
      <li className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-brand-indigo px-4 py-2 whitespace-pre-line text-white">
        {m.text}
      </li>
    );

  return (
    <li className="flex flex-col gap-3">
      <div className="flex max-w-[90%] items-start gap-2">
        <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-indigo/10 text-brand-indigo">
          <Bot className="size-4" />
        </span>
        <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2 whitespace-pre-line">
          {m.text}
        </div>
        {canSpeak && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label={speaking ? t("stopSpeaking") : t("speak")}
            title={speaking ? t("stopSpeaking") : t("speak")}
            onClick={onSpeak}
          >
            {speaking ? <Square /> : <Volume2 />}
          </Button>
        )}
      </div>
      {m.workers && m.workers.length > 0 && (
        <ul className="flex flex-col gap-3 sm:pl-9">
          {m.workers.map((rec, i) => (
            <AiWorkerCard
              key={rec.worker._id}
              rec={rec}
              rank={i + 1}
              search={m.search}
            />
          ))}
        </ul>
      )}
      {m.workers && m.workers.length === 0 && (
        <p className="text-sm text-muted-foreground sm:pl-9">
          {t("workersGone")}
        </p>
      )}
    </li>
  );
}

function Welcome({ onPick }: { onPick: (text: string) => void }) {
  const t = useTranslations("assistant");
  const examples = [t("example1"), t("example2"), t("example3")];
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-indigo/10 text-brand-indigo">
        <Bot className="size-7" />
      </span>
      <h2 className="text-xl font-semibold">{t("welcomeTitle")}</h2>
      <p className="text-muted-foreground">{t("welcomeText")}</p>
      <div className="flex w-full flex-col gap-2">
        {examples.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => onPick(e)}
            className="rounded-lg border px-4 py-2 text-left text-sm transition-colors hover:border-brand-indigo/40 hover:bg-muted"
          >
            {e}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("privacyNote")}</p>
    </div>
  );
}

// ---------------- Composer (text + mic) ----------------

function Composer({
  busy,
  onSend,
}: {
  busy: boolean;
  onSend: (text: string) => Promise<boolean>;
}) {
  const t = useTranslations("assistant");
  const siteLocale = useLocale() as Locale;
  const [text, setText] = useState("");
  const [micLang, setMicLang] = useState<Locale>(siteLocale);
  const micSupported = useRecognitionSupported();
  const before = useRef(""); // what was typed before the mic started

  const voice = useVoiceInput(
    useCallback((spoken: string) => {
      const joined = [before.current, spoken].filter(Boolean).join(" ");
      setText(joined.slice(0, AI_LIMITS.textMax));
    }, []),
  );

  async function submit() {
    const value = text.trim();
    if (!value || busy) return;
    voice.stop();
    setText("");
    if (!(await onSend(value))) setText(value); // failed → give the text back
  }

  function toggleMic() {
    if (voice.listening) {
      voice.stop();
      return;
    }
    before.current = text.trim();
    voice.start(micLang);
  }

  const micErrorText =
    voice.error === "denied"
      ? t("micDenied")
      : voice.error === "no-speech"
        ? t("micNoSpeech")
        : voice.error
          ? t("micError")
          : null;

  return (
    <form
      className="flex flex-col gap-2 border-t p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {voice.listening && (
        <p className="flex items-center gap-2 text-sm text-brand-indigo">
          <span className="size-2 animate-pulse rounded-full bg-red-500" />
          {t("listening", { lang: micLang === "ml" ? "മലയാളം" : "English" })}
        </p>
      )}
      {micErrorText && !voice.listening && (
        <p className="text-sm text-destructive">{micErrorText}</p>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter = new line (like most chat apps)
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={1}
          maxLength={AI_LIMITS.textMax}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="max-h-40 min-h-10 flex-1 resize-none"
        />
        {micSupported && (
          <Button
            type="button"
            variant={voice.listening ? "destructive" : "outline"}
            size="icon"
            onClick={toggleMic}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? t("micStop") : t("micStart")}
            title={voice.listening ? t("micStop") : t("micStart")}
          >
            {voice.listening ? <MicOff /> : <Mic />}
          </Button>
        )}
        <Button
          type="submit"
          size="icon"
          disabled={busy || !text.trim()}
          aria-label={t("send")}
          className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
        >
          {busy ? <Loader2 className="animate-spin" /> : <Send />}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {micSupported ? (
          <span className="flex items-center gap-1">
            {t("micLanguage")}
            {(["ml", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                disabled={voice.listening}
                onClick={() => setMicLang(l)}
                aria-pressed={micLang === l}
                className={cn(
                  "rounded-full border px-2 py-0.5",
                  micLang === l &&
                    "border-brand-indigo bg-brand-indigo/10 font-medium text-foreground",
                )}
              >
                {l === "ml" ? "മലയാളം" : "English"}
              </button>
            ))}
          </span>
        ) : (
          <span>{t("micUnsupported")}</span>
        )}
        <span>
          {text.length}/{AI_LIMITS.textMax}
        </span>
      </div>
    </form>
  );
}
