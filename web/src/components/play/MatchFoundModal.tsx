"use client";

import { motion, AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { useQueueStore } from "@/store/play/queueStore";
import api from "@/lib/axios";
import { useUserStore } from "@/store/useUserStore";
import { FaUser } from "react-icons/fa";
import type { MatchResponse } from "@/store/play/types";

const DEBUG_MATCH_MODAL = false;
const DEBUG_MATCH_STATE: MatchResponse["status"] = "waiting_confirmation";

const debugMatch: MatchResponse = {
  id: "debug-match-found-modal",
  status: DEBUG_MATCH_STATE,
  createdAt: Math.floor(Date.now() / 1000),
  expiresAt: Math.floor(Date.now() / 1000) + 30,
  format: "1v1",
  stake: 1250,
  player1Accepted: false,
  player2Accepted: false,
  player1: {
    id: "debug-player-one",
    username: "Shelby",
    avatarUrl: null,
    level: 24,
    rank: "CHALLENGER",
    currentGK: 6473,
    winStreak: 4,
    totalMatches: 186,
    wins: 121,
    losses: 65,
    winRate: 65,
  },
  player2: {
    id: "debug-player-two",
    username: "KnowledgeKing",
    avatarUrl: null,
    level: 28,
    rank: "ELITE",
    currentGK: 8920,
    winStreak: 7,
    totalMatches: 244,
    wins: 169,
    losses: 75,
    winRate: 69,
  },
};

function AvatarFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-full bg-linear-to-br from-[#6C22D4] to-[#40008c]">
      <FaUser className="text-white/90 text-3xl" />
    </div>
  );
}

export default function MatchFoundModal() {
  const [countdown, setCountdown] = useState(0);
  // local optimistic lock — iAccepted (below) only flips true once a fresh
  // MATCH_ACCEPTED event round-trips back from the server, which has real
  // latency. Without this, rapid double-clicks fired duplicate /enter calls
  // before that event landed, producing the "already accepted" 400s seen in testing.
  const [isEntering, setIsEntering] = useState(false);
  const myUserId = useUserStore((state) => state.id);
  const { currentMatch, setCurrentMatch } = useQueueStore();
  const match = DEBUG_MATCH_MODAL ? debugMatch : currentMatch;

  const status = match?.status;
  const matchConfirmed = status === "confirmed";
  const matchExpired = status === "expired";
  const player1Accepted = match?.player1Accepted;
  const player2Accepted = match?.player2Accepted;

  // player1/player2 are now full MatchPlayer objects ({id, username, ...}),
  // not raw ID strings — comparing the whole object against myUserId was
  // always false and silently made every player think they were player2
  const iAmPlayer1 = DEBUG_MATCH_MODAL || match?.player1?.id === myUserId;

  const myPlayer = iAmPlayer1 ? match?.player1 : match?.player2;
  const opponentPlayer = iAmPlayer1 ? match?.player2 : match?.player1;

  const iAccepted = iAmPlayer1 ? player1Accepted : player2Accepted;
  const opponentAccepted = iAmPlayer1 ? player2Accepted : player1Accepted;

  // countdown — always derived from server expiresAt, never a fresh local timer.
  // Only ticks while the match is actually still awaiting confirmation —
  // once it flips to confirmed/expired, this stops updating so the frozen
  // number doesn't visually contradict the "Match confirmed" text sitting
  // right next to it (both accepting stops the clock immediately on the
  // backend already; this just makes the frontend stop pretending it's
  // still counting down toward something that already resolved).
  useEffect(() => {
    if (!match) return;
    if (match.status !== "waiting_confirmation") return;

    const updateCountdown = () => {
      const seconds = Math.max(
        0,
        Math.ceil((match.expiresAt * 1000 - Date.now()) / 1000),
      );
      setCountdown(seconds);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [match]);

  // clears the modal after confirmed/expired states have had a moment to display
  useEffect(() => {
    if (!currentMatch) return;

    if (matchConfirmed) {
      const timer = setTimeout(() => {
        // TODO: Phase 3 — replace with real navigation into the game once built
      }, 1200);
      return () => clearTimeout(timer);
    }

    if (matchExpired) {
      const timer = setTimeout(() => {
        setCurrentMatch(null);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [currentMatch, matchConfirmed, matchExpired, setCurrentMatch]);

  const handleEnterMatch = async () => {
    if (!currentMatch) return;
    if (countdown <= 0) return;
    if (iAccepted || isEntering) return; // prevent duplicate requests

    setIsEntering(true); // lock immediately, before the network round trip
    try {
      await api.post(`/api/match/${currentMatch.id}/enter`);
    } catch (err) {
      console.error(err);
      setIsEntering(false); // failed — release the lock so they can retry
    }
    // on success we intentionally leave isEntering true; iAccepted will take
    // over once the MATCH_ACCEPTED event lands, and the modal transitions anyway
  };

  // reset the local lock whenever a new match comes in, so it doesn't leak
  // across matches (e.g. after a decline/requeue cycle)
  useEffect(() => {
    setIsEntering(false);
  }, [currentMatch?.id]);

  if (!match) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-1000 bg-[#0A0A0A]"
      >
        <div className="flex h-full flex-col items-center justify-center px-6">
          {/* Match Found */}
          <motion.p
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 text-sm font-semibold uppercase tracking-[0.25em] text-green-400"
          >
            Match Found
          </motion.p>

          {/* Players */}
          <div className="flex items-center gap-8 sm:gap-16">
            <div className="flex flex-col items-center">
              <div
                className={`
                  h-20 w-20 overflow-hidden rounded-full transition-all duration-300
                  ${
                    iAccepted
                      ? "border-green-400 shadow-[0_0_25px_rgba(74,222,128,.5)] opacity-100"
                      : "border-white/10 opacity-50"
                  }
                `}
              >
                <AvatarFallback />
              </div>
              {/* was rendering the whole player object before — .username is the actual display value */}
              <p className="mt-3 text-white font-semibold">{myPlayer?.username}</p>
            </div>

            <h1 className="text-5xl font-black text-[#F5A623]">VS</h1>

            <div className="flex flex-col items-center">
              <div
                className={`
                  h-20 w-20 overflow-hidden rounded-full transition-all duration-300
                  ${
                    opponentAccepted
                      ? "border-green-400 shadow-[0_0_25px_rgba(74,222,128,.5)] opacity-100"
                      : "border-white/10 opacity-50"
                  }
                `}
              >
                <AvatarFallback />
              </div>
              <p className="mt-3 text-white/70 font-semibold">{opponentPlayer?.username}</p>
            </div>
          </div>

          {/* Countdown */}
          <div className="mt-12 flex flex-col items-center">
            <div
              className={`
                flex h-24 w-24 items-center justify-center rounded-full border-4 transition-colors
                ${
                  matchConfirmed
                    ? "border-green-500"
                    : matchExpired
                    ? "border-red-500"
                    : "border-purple-500"
                }
              `}
            >
              <span className="text-3xl font-bold text-white">{countdown}</span>
            </div>

            <p className="mt-3 text-sm text-white/50">
              {matchConfirmed
                ? "Match confirmed"
                : matchExpired
                ? "Match expired"
                : "Waiting for confirmation"}
            </p>
          </div>

          {/* Enter Match — no decline button by design, timeout-only prevents cooldown-dodging */}
          <button
            onClick={handleEnterMatch}
            disabled={iAccepted || isEntering || countdown <= 0}
            className={`mt-12 w-full max-w-sm rounded-xl py-4 font-bold text-white kaown-gradient transition-all ${
              iAccepted || isEntering || countdown <= 0 ? "opacity-60 cursor-not-allowed" : ""
            }`}
          >
            {isEntering && !iAccepted ? "Entering..." : "Enter Match"}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
