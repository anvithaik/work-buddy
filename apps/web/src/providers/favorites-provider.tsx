"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "./auth-provider";

interface FavoritesContextValue {
  canSave: boolean; // false for admins (they don't save workers)
  ready: boolean; // the saved list has been loaded
  isSaved: (workerId: string) => boolean;
  isOwn: (workerId: string) => boolean; // the logged-in user's own worker profile (no ♥ there)
  toggle: (workerId: string) => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

// Knows which workers the logged-in user has saved (♥), so every heart button
// on any page shows the right state without asking the API again.
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("favorites");
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [ownWorkerId, setOwnWorkerId] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null); // which user's list is loaded
  const canSave = !user?.roles.includes("admin");
  const loggedIn = status === "ready" && !!user && canSave;

  // Load saved ids after login; forget them after logout.
  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    api
      .get<{ ids: string[]; ownWorkerId: string | null }>("/favorites/ids")
      .then(({ data }) => {
        if (cancelled) return;
        setIds(new Set(data.ids));
        setOwnWorkerId(data.ownWorkerId);
        setLoadedFor(user?._id ?? null);
      })
      .catch((err: unknown) =>
        console.error("[favorites] Could not load:", err),
      );
    return () => {
      cancelled = true;
    };
  }, [loggedIn, user?._id]);

  const isSaved = useCallback(
    (id: string) => loggedIn && ids.has(id),
    [loggedIn, ids],
  );

  const isOwn = useCallback(
    (id: string) => loggedIn && ownWorkerId === id,
    [loggedIn, ownWorkerId],
  );

  const toggle = useCallback(
    async (id: string) => {
      // Not logged in → log in first, then come back to this page.
      if (!loggedIn) {
        toast.info(t("loginFirst"));
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      const saved = ids.has(id);
      // Optimistic: change the heart immediately, undo if the API call fails.
      const flip = (add: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (add) next.add(id);
          else next.delete(id);
          return next;
        });
      flip(!saved);
      try {
        if (saved) await api.delete(`/favorites/${id}`);
        else await api.put(`/favorites/${id}`);
        toast.success(saved ? t("removed") : t("saved"));
      } catch (err) {
        console.error("[favorites] Toggle failed:", err);
        flip(saved);
        // 4xx = the API said why (e.g. "worker not found") → show that reason.
        // Network / server errors → the general "try again" message.
        const reason =
          err instanceof ApiError &&
          err.status !== null &&
          err.status >= 400 &&
          err.status < 500
            ? err.message
            : t("error");
        toast.error(reason);
      }
    },
    [loggedIn, ids, router, pathname, t],
  );

  const ready = loggedIn && loadedFor === user?._id;
  const value = useMemo(
    () => ({ canSave, ready, isSaved, isOwn, toggle }),
    [canSave, ready, isSaved, isOwn, toggle],
  );
  return <FavoritesContext value={value}>{children}</FavoritesContext>;
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx)
    throw new Error("useFavorites must be used inside <FavoritesProvider>");
  return ctx;
}
