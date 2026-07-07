import { create } from "zustand";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/axios";
import type { FormatKey } from "./matchStore";
import type { MatchResponse, SessionRecoveryResponse } from "./types";

// ─── Declined-match memory (localStorage) ────────────────────────────────────
// Only ever relevant to match_found now — confirmed no longer offers a
// decline path since nothing is actually at stake yet (GK isn't charged
// until the post-confirmation escrow step, which doesn't exist yet).

const DECLINED_KEY = "kaown_declined_matches";

function getDeclinedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DECLINED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function wasDeclined(matchId: string): boolean {
  return getDeclinedIds().includes(matchId);
}

function markDeclined(matchId: string) {
  if (typeof window === "undefined") return;
  try {
    const ids = getDeclinedIds();
    if (!ids.includes(matchId)) {
      window.localStorage.setItem(DECLINED_KEY, JSON.stringify([...ids, matchId].slice(-50)));
    }
  } catch {
    // localStorage full/unavailable — worst case we re-ask once, not fatal
  }
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface QueueState {
  queueActive: boolean;
  queueFormat: FormatKey | null;
  queueStake: number | null;
  queueStartedAt: number | null;

  estimatedWait: number;


  currentMatch: MatchResponse | null;

  cooldownExpiresAt: number | null;

  // only ever "match_found" now — confirmed auto-resumes directly with no
  // consent gate, since nothing is at stake yet at that point
  pendingRejoin: MatchResponse | null;
  pendingRejoinState: "match_found" | null;

  isRecovering: boolean;

  startQueue: (
    format: FormatKey, 
    stake: number, 
    estimatedWait?: number,
    joinedAtUnixSeconds?: number,
  
  ) => void;
  stopQueue: () => Promise<void>;

  setCurrentMatch: (match: MatchResponse | null) => void;
  setCooldownExpiresAt: (expiresAtUnixSeconds: number | null) => void;
  handleWebSocketMessage: (message: { type: string; data: MatchResponse }) => void;

  hydrateFromRecovery: () => Promise<void>;
  refreshCooldownIfApplicable: () => Promise<void>;

  acceptRejoin: () => void;
  declineRejoin: () => void;
}

export const useQueueStore = create<QueueState>((set, get) => ({
  queueActive: false,
  queueFormat: null,
  queueStake: null,
  queueStartedAt: null,

  estimatedWait: 12,


  currentMatch: null,
  cooldownExpiresAt: null,

  pendingRejoin: null,
  pendingRejoinState: null,

  isRecovering: false,

  startQueue: (format, stake, estimatedWait, joinedAtUnixSeconds) =>
    set((state) => ({
      queueActive: state.currentMatch ? false : true,
      queueFormat: format,
      queueStake: stake,
      // real backend timestamp when available — this is what makes the
      // elapsed timer and 3-minute dialog correct across a refresh, instead
      // of restarting from "now" every time
      queueStartedAt: joinedAtUnixSeconds ? joinedAtUnixSeconds * 1000 : Date.now(),
      currentMatch: state.currentMatch,
      estimatedWait: estimatedWait ?? 12,
    })),

  stopQueue: async () => {
    const { queueFormat, queueStake } = get();

    set({
      queueActive: false,
      queueFormat: null,
      queueStake: null,
      queueStartedAt: null,
      currentMatch: null,
    });

    if (!queueFormat || queueStake === null) return;

    try {
      await api.delete("/api/queue/leave", {
        data: { format: queueFormat, stake: queueStake },
      });
    } catch (err) {
      console.error("failed to leave queue on backend:", err);
    }
  },

  setCurrentMatch: (match) => set({ currentMatch: match }),

  setCooldownExpiresAt: (expiresAtUnixSeconds) => set({ cooldownExpiresAt: expiresAtUnixSeconds }),

  handleWebSocketMessage: (message) => {
    switch (message.type) {
      case "MATCH_FOUND":
        set({ currentMatch: message.data, queueActive: false });
        break;

      case "MATCH_ACCEPTED":
        set({ currentMatch: message.data });
        break;

      case "MATCH_CONFIRMED":
        set({ currentMatch: message.data, queueActive: false });
        break;

      case "MATCH_EXPIRED":
        set({ currentMatch: message.data, queueActive: false });
        get().refreshCooldownIfApplicable();
        break;

      case "PLAYER_REQUEUED":
        set({ currentMatch: null, queueActive: true, queueStartedAt: Date.now() });
        break;

      default:
        break;
    }
  },

  hydrateFromRecovery: async () => {
    set({ isRecovering: true });

    try {
      const res = await api.get<{ success: boolean; data: SessionRecoveryResponse }>(
        "/api/session/recovery",
      );
      const recovery = res.data.data;

      switch (recovery.state) {
        case "match_found": {
          if (!recovery.match) break;
          if (wasDeclined(recovery.match.id)) break;

          // if this is the SAME match we already have loaded locally, this is
          // just a brief WS reconnect blip mid-session, not a real "recovering
          // after losing state" scenario (e.g. an actual page reload). Don't
          // re-ask a consent question for a match the player is already
          // actively looking at — just quietly refresh the data.
          if (get().currentMatch?.id === recovery.match.id) {
            set({ currentMatch: recovery.match });
            break;
          }

          set({ pendingRejoin: recovery.match, pendingRejoinState: "match_found" });
          break;
        }

        case "confirmed":
          // no consent gate here — nothing is at stake yet (GK isn't charged
          // until the post-confirmation escrow step), so there's no real
          // decision for the player to make. Just resume directly.
          if (recovery.match) {
            set({ currentMatch: recovery.match, queueActive: false });
          }
          break;

        case "searching":
          // restored — a page refresh with a genuinely active queue entry
          // should show the banner again. The actual "don't resurrect stale
          // state" problem is solved at logout (which now proactively clears
          // queue membership), not by refusing to recover here.
          if (recovery.queue) {
            set({
              queueActive: true,
              queueFormat: recovery.queue.format,
              queueStake: recovery.queue.stake,
              estimatedWait: recovery.queue.estimatedWaitSeconds,
               // real original join time now, not Date.now() — fixes both the
              // elapsed-timer-resets-on-refresh cosmetic issue AND makes the
              // 3-minute dialog fire at the correct real elapsed time
              queueStartedAt: recovery.queue.joinedAt * 1000,
              currentMatch: null,
            });
          }
          break;

        case "cooldown":
          if (recovery.cooldown) {
            set({ cooldownExpiresAt: recovery.cooldown.expiresAt });
          }
          break;

        case "idle":
        default:
          break;
      }
    } catch (err) {
      console.error("failed to recover session:", err);
    } finally {
      set({ isRecovering: false });
    }
  },

  refreshCooldownIfApplicable: async () => {
    try {
      const res = await api.get<{ success: boolean; data: SessionRecoveryResponse }>(
        "/api/session/recovery",
      );
      const recovery = res.data.data;

      if (recovery.state === "cooldown" && recovery.cooldown) {
        const prevExpiresAt = get().cooldownExpiresAt;
        const wasAlreadyOnCooldown = !!prevExpiresAt && prevExpiresAt > Date.now() / 1000;

        set({ cooldownExpiresAt: recovery.cooldown.expiresAt });

        if (!wasAlreadyOnCooldown) {
          toast.error(
            `You're on cooldown for missing a match confirmation. Available again in ${recovery.cooldown.remainingSeconds}s.`,
          );
        }
      }
    } catch (err) {
      console.error("failed to refresh cooldown state:", err);
    }
  },

  acceptRejoin: () => {
    const { pendingRejoin } = get();
    if (!pendingRejoin) return;
    set({
      currentMatch: pendingRejoin,
      pendingRejoin: null,
      pendingRejoinState: null,
      queueActive: false,
    });
  },

  declineRejoin: () => {
    const { pendingRejoin } = get();
    if (pendingRejoin) markDeclined(pendingRejoin.id);
    set({ pendingRejoin: null, pendingRejoinState: null });
  },
}));

// ─── Shared cooldown-remaining hook ───────────────────────────────────────────
export function useCooldownRemaining(): number {
  const cooldownExpiresAt = useQueueStore((state) => state.cooldownExpiresAt);
  const [, forceTick] = useState(0);

  useEffect(() => {
    if (!cooldownExpiresAt) return;
    const interval = setInterval(() => forceTick((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, [cooldownExpiresAt]);

  if (!cooldownExpiresAt) return 0;
  return Math.max(0, Math.ceil(cooldownExpiresAt - Date.now() / 1000));
}