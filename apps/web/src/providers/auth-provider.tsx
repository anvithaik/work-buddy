"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, signOut, type User as FirebaseUser } from "firebase/auth";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { API_ERROR_CODES, NAME_MIN, type SyncUserInput } from "@workbuddy/shared";
import { api, ApiError } from "@/lib/api";
import { auth } from "@/lib/firebase";
import {
  clearPendingRegistration,
  readPendingRegistration,
  type PendingRegistration,
} from "@/lib/pending-registration";
import type { AppUser } from "@/lib/types";

// Every possible login situation. Pages decide what to show based on this.
export type AuthStatus =
  | "loading" //       still checking
  | "signed-out" //    nobody logged in
  | "unverified" //    email/password account, email not verified yet
  | "needs-profile" // logged in with Firebase, but no Work Buddy account and no usable name
  | "ready" //         fully logged in — `user` is available
  | "error"; //        could not reach the backend

interface AuthState {
  status: AuthStatus;
  firebaseUser: FirebaseUser | null;
  user: AppUser | null;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  refresh: () => Promise<void>;
  completeProfile: (input: SyncUserInput) => Promise<void>;
  updateUser: (user: AppUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// POST /auth/sync: create (or fetch) the Work Buddy account for this Firebase user.
async function syncAccount(fbUser: FirebaseUser, data: PendingRegistration): Promise<AppUser> {
  const name = data.name?.trim() || fbUser.displayName?.trim() || "";
  const body: SyncUserInput = { name, phone: data.phone || undefined };
  const { data: user } = await api.post<AppUser>("/auth/sync", body);
  clearPendingRegistration();
  return user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("auth.errors");
  // Keep the latest translator in a ref so changing language doesn't re-run the login check.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const [state, setState] = useState<AuthState>({
    status: "loading",
    firebaseUser: null,
    user: null,
    error: null,
  });

  // If two checks overlap (fast logout/login), only the newest one may update the state.
  const runId = useRef(0);

  const load = useCallback(async (fbUser: FirebaseUser | null) => {
    const id = ++runId.current;
    const update = (next: AuthState) => {
      if (id === runId.current) setState(next);
    };

    if (!fbUser) {
      update({ status: "signed-out", firebaseUser: null, user: null, error: null });
      return;
    }
    // Google accounts are always verified; email/password accounts must click the link first.
    if (!fbUser.emailVerified) {
      update({ status: "unverified", firebaseUser: fbUser, user: null, error: null });
      return;
    }

    update({ status: "loading", firebaseUser: fbUser, user: null, error: null });
    try {
      const { data: user } = await api.get<AppUser>("/auth/me");
      clearPendingRegistration();
      update({ status: "ready", firebaseUser: fbUser, user, error: null });
    } catch (err) {
      if (err instanceof ApiError && err.code === API_ERROR_CODES.REGISTRATION_REQUIRED) {
        // Logged in with Firebase but no Work Buddy account yet → create it automatically
        // (everyone starts as a customer). Name: register form, else the Google name.
        const pending = readPendingRegistration();
        const name = pending?.name?.trim() || fbUser.displayName?.trim() || "";
        if (name.length >= NAME_MIN) {
          try {
            const user = await syncAccount(fbUser, { ...pending, name });
            update({ status: "ready", firebaseUser: fbUser, user, error: null });
            return;
          } catch (syncErr) {
            console.error("[auth] Automatic registration failed:", syncErr);
            // fall through to the profile form so the user can fix it
          }
        }
        update({ status: "needs-profile", firebaseUser: fbUser, user: null, error: null });
        return;
      }

      if (err instanceof ApiError && err.code === API_ERROR_CODES.EMAIL_NOT_VERIFIED) {
        update({ status: "unverified", firebaseUser: fbUser, user: null, error: null });
        return;
      }

      if (err instanceof ApiError && err.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
        toast.error(tRef.current("accountSuspended"));
        await signOut(auth); // triggers onAuthStateChanged → "signed-out"
        return;
      }

      // Anything else (server down, bug): tell the user and log it — never fail silently.
      console.error("[auth] Could not load the account:", err);
      const message =
        err instanceof ApiError && err.isNetworkError
          ? tRef.current("network")
          : tRef.current("generic");
      toast.error(message);
      update({ status: "error", firebaseUser: fbUser, user: null, error: message });
    }
  }, []);

  // Firebase calls this on page load and on every login/logout.
  useEffect(() => onAuthStateChanged(auth, (fbUser) => void load(fbUser)), [load]);

  // Re-check after the user verified their email or after an error.
  const refresh = useCallback(async () => {
    const current = auth.currentUser;
    if (current) {
      await current.reload(); // fetch the latest emailVerified value
      await current.getIdToken(true); // new token that includes email_verified = true
    }
    await load(auth.currentUser);
  }, [load]);

  const completeProfile = useCallback(async (input: SyncUserInput) => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error("Not logged in");
    const user = await syncAccount(fbUser, input);
    setState({ status: "ready", firebaseUser: fbUser, user, error: null });
  }, []);

  // After "My profile" is saved: show the saved account everywhere (sidebar, menu)
  // straight away — no reload, so no loading spinner.
  const updateUser = useCallback((user: AppUser) => {
    setState((s) => (s.status === "ready" ? { ...s, user } : s));
  }, []);

  const logout = useCallback(async () => {
    clearPendingRegistration();
    await signOut(auth);
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, completeProfile, updateUser, logout }),
    [state, refresh, completeProfile, updateUser, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

// Hook used by pages/components: const { status, user, logout } = useAuth();
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
