"use client";
import { useEffect } from "react";
import api from "@/lib/axios";
import { useUserStore } from "@/store/useUserStore";
import { useQueueStore } from "@/store/play/queueStore";
import { useHeartbeat } from "@/hooks/useHeartbeat";
import { connectWebSocket, disconnectWebSocket } from "@/lib/websocket";

// AuthInitializer restores the user's session and starts background recovery services.
export default function AuthInitializer() {
  const setUser = useUserStore((state) => state.setUser);
  const hydrateFromRecovery = useQueueStore(
    (state) => state.hydrateFromRecovery,
  );

  // Start the heartbeat service once for the entire authenticated session.
  useHeartbeat();

  useEffect(() => {
    // 1. Restore the authenticated user.
    api
      .get("/api/auth/me")
      .then((res) => {
        setUser(res.data.data);
        //2. only attempt recovery once we know auth actually succeeded
        return hydrateFromRecovery();
      })
      // 3. Interceptor already tried refresh on a 401 — failing here means truly logged out
      .catch(() => {});
  }, [setUser, hydrateFromRecovery]);


  // WS connection now lives here instead of Play.tsx — this component is
  // mounted in (app)/layout.tsx, which every route under (app) shares, so the
  // socket stays open (and MATCH_FOUND keeps arriving) no matter what page
  // the player is on, not just while they're sitting on /play
  useEffect(() => {
    connectWebSocket();
    return () => {
      disconnectWebSocket();
    };
  }, []);

  useEffect(() => {
    // Re-sync the player's session whenever they return to the app.

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        hydrateFromRecovery();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [hydrateFromRecovery]);

  return null; // renders nothing, just runs the effect
}
