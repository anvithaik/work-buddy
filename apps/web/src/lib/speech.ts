"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Locale } from "@workbuddy/shared";

// Browser speech features (no extra service, no cost):
//  - Speech RECOGNITION (mic → text): Web Speech API, Chrome / Edge / Safari.
//    Malayalam = "ml-IN", English = "en-IN".
//  - Speech SYNTHESIS (text → voice): speechSynthesis with the device's voices.
//    Not every device has a Malayalam voice → then we show text only (your decision).

// ---------------- Recognition (voice input) ----------------

// The small part of the Web Speech API we use (TypeScript has no built-in types for it).
interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const noSubscribe = () => () => {};

// true only in the browser AND when it supports speech recognition.
export function useRecognitionSupported(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => !!recognitionCtor(),
    () => false, // on the server: unknown → hide the mic
  );
}

export type MicError = "denied" | "no-speech" | "network" | "other";

// Mic button logic. `onText` receives the words (live while speaking, final at the end).
export function useVoiceInput(onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  const rec = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  // Stop listening when the page is left.
  useEffect(() => () => rec.current?.abort(), []);

  const start = useCallback((lang: Locale) => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    rec.current?.abort();
    const r = new Ctor();
    r.lang = lang === "ml" ? "ml-IN" : "en-IN";
    r.interimResults = true;
    r.continuous = false; // stops by itself after a pause
    r.onresult = (e) => {
      let text = "";
      let final = false;
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
        final = e.results[i].isFinal;
      }
      onTextRef.current(text.trim(), final);
    };
    r.onerror = (e) => {
      console.error("[voice] Recognition error:", e.error);
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "denied"
          : e.error === "no-speech"
            ? "no-speech"
            : e.error === "network"
              ? "network"
              : e.error === "aborted"
                ? null
                : "other",
      );
    };
    r.onend = () => setListening(false);
    rec.current = r;
    setError(null);
    try {
      r.start();
      setListening(true);
    } catch (err) {
      console.error("[voice] Could not start:", err);
      setError("other");
    }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);

  return { listening, error, start, stop };
}

// ---------------- Synthesis (voice replies) ----------------

function synth(): SpeechSynthesis | undefined {
  return typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : undefined;
}

function subscribeVoices(onChange: () => void) {
  const s = synth();
  s?.addEventListener("voiceschanged", onChange);
  return () => s?.removeEventListener("voiceschanged", onChange);
}

// Number of voices on this device (voices load a moment after the page opens).
function useVoiceCount(): number {
  return useSyncExternalStore(
    subscribeVoices,
    () => synth()?.getVoices().length ?? 0,
    () => 0,
  );
}

// The best voice for a language: Malayalam → any "ml" voice; English → Indian English first.
function pickVoice(lang: Locale): SpeechSynthesisVoice | undefined {
  const voices = synth()?.getVoices() ?? [];
  const tag = (v: SpeechSynthesisVoice) =>
    v.lang.toLowerCase().replace("_", "-");
  if (lang === "ml") return voices.find((v) => tag(v).startsWith("ml"));
  return (
    voices.find((v) => tag(v) === "en-in") ??
    voices.find((v) => tag(v).startsWith("en"))
  );
}

// Read messages aloud. canSpeak(lang) = false → show the "text only" note instead.
export function useSpeaker() {
  const voiceCount = useVoiceCount();
  const supported = useSyncExternalStore(
    noSubscribe,
    () => !!synth(),
    () => false,
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Stop talking when the page is left.
  useEffect(() => () => synth()?.cancel(), []);

  const canSpeak = useCallback(
    (lang: Locale) => voiceCount > 0 && !!pickVoice(lang),
    [voiceCount],
  );

  const stop = useCallback(() => {
    synth()?.cancel();
    setSpeakingId(null);
  }, []);

  // Returns false when this device has no voice for the language.
  const speak = useCallback(
    (id: string, text: string, lang: Locale): boolean => {
      const s = synth();
      const voice = pickVoice(lang);
      if (!s || !voice) return false;
      s.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 1;
      u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
      u.onerror = (e) => {
        if (e.error !== "canceled" && e.error !== "interrupted")
          console.error("[voice] Speaking failed:", e.error);
        setSpeakingId((cur) => (cur === id ? null : cur));
      };
      setSpeakingId(id);
      s.speak(u);
      return true;
    },
    [],
  );

  return { supported, canSpeak, speak, stop, speakingId };
}
