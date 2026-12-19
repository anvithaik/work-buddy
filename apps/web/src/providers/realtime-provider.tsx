"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { browserApiUrl } from "@/lib/env";
import { auth } from "@/lib/firebase";
import { useAuth } from "./auth-provider";

const RealtimeContext = createContext<Socket | null>(null);

// The live connection (Socket.IO) to our API — open only while someone is logged in.
// We only LISTEN here ("notification", "message", "read"); sending goes through the REST API.
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const userId = status === "ready" ? user?._id : undefined;

  useEffect(() => {
    if (!userId) return;
    const s = io(browserApiUrl(), {
      // Called on every (re)connect → always a fresh Firebase token (they expire after 1 hour).
      auth: (send) => {
        const current = auth.currentUser;
        if (!current) return send({});
        current
          .getIdToken()
          .then((token) => send({ token }))
          .catch((err: unknown) => {
            console.error("[realtime] Could not get a login token:", err);
            send({});
          });
      },
    });
    s.on("connect_error", (err) =>
      console.error("[realtime] Connection problem:", err.message),
    );
    // The server disconnects a socket whose token it refuses → try once more with a fresh token.
    s.on("disconnect", (reason) => {
      if (reason === "io server disconnect")
        setTimeout(() => s.connect(), 3000);
    });
    // Store it once connected (setState inside a callback, not directly in the effect).
    s.on("connect", () => setSocket(s));
    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
    };
  }, [userId]);

  return (
    <RealtimeContext value={userId ? socket : null}>{children}</RealtimeContext>
  );
}

// Run `handler` whenever the server sends `event` (while logged in).
// The latest handler is always used, so it can read fresh state without re-subscribing.
export function useRealtimeEvent<T>(
  event: string,
  handler: (payload: T) => void,
): void {
  const socket = useContext(RealtimeContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!socket) return;
    const listener = (payload: T) => latest.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [socket, event]);
}
