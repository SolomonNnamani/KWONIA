import { create } from "zustand";
import api from "@/lib/axios";
import type { FormatKey } from "./matchStore";
import type { MatchResponse, SessionRecoveryResponse } from "./types";

// ─── Declined-match memory (localStorage) ────────────────────────────────────
// If a player says "No" to rejoining a recovered match, we remember that
// specific matchId so we don't ask again on the next refresh/reconnect for
// the same match — it'll naturally expire and resolve on the backend regardless.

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
      // bounded so this doesn't grow forever across a long-lived session
      window.localStorage.setItem(
        DECLINED_KEY,
        JSON.stringify([...ids, matchId].slice(-50)),
      );
    }
  } catch {
    // localStorage full/unavailable — worst case we re-ask once, not fatal
  }
}

//---------------------Store---------------------------------

interface QueueState {
  queueActive: boolean;
  queueFormat: FormatKey | null;
  queueStake: number | null;
  queueStartedAt: number | null;
  estimatedWait: number;

  currentMatch: MatchResponse | null;
  // Remaining cooldown returned by the backend.
  cooldownRemaining: number;

  // a match/confirmation recovered from the backend that the player hasn't
  // yet agreed to rejoin — separate from currentMatch so the modal doesn't
  // silently pop back open without asking first
  pendingRejoin: MatchResponse | null;
  pendingRejoinState: "match_found" | "confirmed" | null;

  // Tracks whether session recovery is currently in progress.
  isRecovering: boolean;
  startQueue: (
    format: FormatKey,
    stake: number,
    estimatedWait?: number,
  ) => void;
  stopQueue: () => Promise<void>;
  setCurrentMatch: (match: MatchResponse | null) => void;
  handleWebSocketMessage: (message: {
    type: string;
    data: MatchResponse;
  }) => void;
  setCooldownRemaining: (seconds: number) => void;
  // Restores the player's active session from the backend.
  hydrateFromRecovery: () => Promise<void>;

  // narrow recheck used right after a match expires — only touches
  // cooldownRemaining, leaves currentMatch/queueActive alone so it doesn't
  // clobber the "match expired" message the modal is mid-way through showing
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
  cooldownRemaining: 0,

  pendingRejoin: null,
  pendingRejoinState: null,
  isRecovering: false,

  startQueue: (format, stake, estimatedWait) =>
    set((state) => ({
      // 1. if a match already arrived, we're not "still searching" anymore
      queueActive: state.currentMatch ? false : true,
      queueFormat: format,
      queueStake: stake,
      queueStartedAt: Date.now(),
      // Prevent late join responses from clearing an active match.
      currentMatch: state.currentMatch,
      estimatedWait: estimatedWait ?? 12,
    })),

  stopQueue: async () => {
    const { queueFormat, queueStake } = get();
    // Reset local queue state before notifying the backend.

    set({
      queueActive: false,
      queueFormat: null,
      queueStake: null,
      queueStartedAt: null,
      currentMatch: null,
    });

    // only bother calling the backend if we actually knew what queue we were in

    if (!queueFormat || queueStake === null) return;

    try {
      await api.delete("/api/queue/leave", {
        data: { format: queueFormat, stake: queueStake },
      });
    } catch (err) {
      // Ignore leave failures since the backend will eventually expire the session.
      console.error("failed to leave queue on backend:", err);
    }
  },

  setCurrentMatch: (match) =>
    set({
      currentMatch: match,
    }),

  setCooldownRemaining: (seconds) => set({ cooldownRemaining: seconds }),

  handleWebSocketMessage: (message) => {
    switch (message.type) {
      case "MATCH_FOUND":
        set({
          currentMatch: message.data,
          queueActive: false,
        });
        break;

      case "MATCH_ACCEPTED":
        set({
          currentMatch: message.data,
        });
        break;

      case "MATCH_CONFIRMED":
        set({
          currentMatch: message.data,
          queueActive: false,
        });
        break;

      case "MATCH_EXPIRED":
        set({
          currentMatch: message.data,
          queueActive: false,
        });
        // cooldown may have just been applied server-side (if this player
        // ignored the match) — recheck now instead of waiting for a refresh
        // or a failed join attempt to reveal it
        get().refreshCooldownIfApplicable();
        break;

      case "PLAYER_REQUEUED":
        // Restore searching after the backend requeues the player.
        // Keep the previous wait estimate until the backend provides a new one.
        set({
          currentMatch: null,
          queueActive: true,
          queueStartedAt: Date.now(),
        });
        break;

      default:
        break;
    }
  },

  hydrateFromRecovery: async () => {
    set({ isRecovering: true });

    try {
      const res = await api.get<{
        success: boolean;
        data: SessionRecoveryResponse;
      }>("/api/session/recovery");

      const recovery = res.data.data;

      switch (recovery.state) {
        case "match_found":
        case "confirmed":
          if (recovery.match) {
            if (wasDeclined(recovery.match.id)) {
              // player already said no to this exact match — don't ask again,
              // let it resolve naturally on the backend (expire/cooldown as normal)
              break;
            }
            // don't set currentMatch directly — surface a consent prompt first
            set({
              pendingRejoin: recovery.match,
              pendingRejoinState: recovery.state,
            });
          }
          break;

        case "searching":
          // intentionally not restoring queueActive/banner here anymore —
          // product decision: a player should manually re-initiate search
          // after a fresh login/reload rather than silently resuming
          break;

        case "cooldown":
          if (recovery.cooldown) {
            set({
              cooldownRemaining: recovery.cooldown.remainingSeconds,
            });
          }
          break;

        case "idle":
        default:
          // Reset the queue when no active session exists.
          break;
      }
    } catch (err) {
      // Ignore recovery failures and fall back to the default state.
      console.error("failed to recover session:", err);
    } finally {
      set({ isRecovering: false });
    }
  },


  refreshCooldownIfApplicable: async() => {
    try{
      const res = await api.get<{
        success:boolean;
        data:SessionRecoveryResponse;
      }>(
        "/api/session/recovery",
      );

      const recovery = res.data.data;
       // only act if this player specifically landed on cooldown — anything
      // else (idle, requeued into a new match, etc.) is left completely alone

      if (recovery.state === "cooldown" && recovery.cooldown){
        set({cooldownRemaining:recovery.cooldown.remainingSeconds});
      }



    }catch (err){
       console.error("failed to refresh cooldown state:", err);
    }
  },

  acceptRejoin: () => {
    const {pendingRejoin} = get();
    if(!pendingRejoin) return;
  set({
      currentMatch: pendingRejoin,
      pendingRejoin: null,
      pendingRejoinState: null,
      queueActive: false,
    });
  },

   declineRejoin: () => {
    const { pendingRejoin } = get();
    if (pendingRejoin) {
      markDeclined(pendingRejoin.id);
    }
    set({ pendingRejoin: null, pendingRejoinState: null });
  },



}));
