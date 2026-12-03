import type { DistanceLabel, Locale } from "@workbuddy/shared";
import type { WorkerCardData } from "./worker-types";

// Shapes returned by the API's /ai routes (see apps/api/src/ai/ai.service.ts).

export interface AiChatSummary {
  _id: string;
  title: string;
  updatedAt: string;
}

export interface AiFreeSlot {
  slotId: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface AiRecommendation {
  worker: WorkerCardData; // read fresh from the database
  score: number; // 0–100
  distance: DistanceLabel;
  freeSlot?: AiFreeSlot;
}

// What the assistant understood — used to pre-fill the request form.
export interface AiSearch {
  categoryId: string;
  date: string;
  time?: string;
  district?: string;
  pincode?: string;
  notes?: string;
}

export interface AiChatMessage {
  _id: string;
  role: "user" | "assistant";
  text: string;
  lang: Locale;
  at: string;
  workers?: AiRecommendation[];
  search?: AiSearch;
}

export interface AiChat {
  _id: string;
  title: string;
  updatedAt: string;
  messages: AiChatMessage[];
}
