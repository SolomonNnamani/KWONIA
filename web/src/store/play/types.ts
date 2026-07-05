import type { FormatKey } from "./matchStore";

// mirrors backend models.MatchPlayer — only id/username are populated for now,
// the rest are reserved fields the backend already sends as null
export interface MatchPlayer {
  id: string;
  username: string;
  avatarUrl?: string | null;
  level?: number | null;
  rank?: string | null;
  currentGK?: number | null;
  winStreak?: number | null;
  totalMatches?: number | null;
  wins?: number | null;
  losses?: number | null;
  winRate?: number | null;
}

// mirrors backend models.MatchResponse exactly — this is what every match-related
// endpoint and every WS event payload actually returns
export interface MatchResponse {
  id: string;
  player1: MatchPlayer;
  player2: MatchPlayer;
  format: FormatKey;
  stake: number;
  player1Accepted: boolean;
  player2Accepted: boolean;
  status: "waiting_confirmation" | "confirmed" | "expired";
  createdAt: number; // unix seconds — multiply by 1000 before passing to Date()
  expiresAt: number; // unix seconds — multiply by 1000 before passing to Date()
}

// mirrors backend GET /api/session/recovery response shapes
export interface SessionRecoveryQueue {
  format: FormatKey;
  stake: number;
  estimatedWaitSeconds: number;
}

export interface SessionRecoveryCooldown {
  remainingSeconds: number;
}

export interface SessionRecoveryResponse {
  state: "idle" | "searching" | "match_found" | "confirmed" | "cooldown";
  queue?: SessionRecoveryQueue;
  match?: MatchResponse;
  cooldown?: SessionRecoveryCooldown;
}