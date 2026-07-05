"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { IoClose } from "react-icons/io5";
import { FaUser, FaUserFriends, FaUsers } from "react-icons/fa";
import { HiLightningBolt } from "react-icons/hi";
import { useMatchStore } from "@/store/play/matchStore";
import type { FormatKey } from "@/store/play/matchStore";
import { useRouter } from "next/navigation";
import { useQueueStore } from "@/store/play/queueStore";
import api from "@/lib/axios";
import { toast } from "sonner";
import axios from "axios";

// ─── Icon Map (icons can't be stored in Zustand — JSX isn't serializable) ────

const iconMap = {
  FaUser: <FaUser />,
  FaUserFriends: <FaUserFriends />,
  FaUsers: <FaUsers />,
};

// ─── Prize Calculator ─────────────────────────────────────────────────────────

function getPrizePool(gk: number, platformFee: number, playerCount: number): number {
  const totalPot = gk * playerCount;
  return Math.floor(totalPot * (1 - platformFee));
}
// ─── Props ────────────────────────────────────────────────────────────────────

interface ModalProps {
  format: FormatKey;
  onClose: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function Modal({ format, onClose }: ModalProps) {
  const [isJoining, setIsJoining] = useState(false);
  const router = useRouter();

  // Pull everything from store
  const { startQueue, cooldownRemaining, setCooldownRemaining, queueActive, currentMatch } = useQueueStore();
  const {
    isLoading,
    error,
    entryTiers,
    formatInfo,
    selectedTierIndex,
    setSelectedTierIndex,
  } = useMatchStore();

  const tiers = entryTiers[format];
  const info = formatInfo[format];
  const selectedTier =
    selectedTierIndex !== null ? tiers[selectedTierIndex] : null;
  const prizePool = selectedTier
    ? getPrizePool(selectedTier.gk, selectedTier.platformFee, info.playerCount)
    : null;


    // already searching or already have a match pending elsewhere — block
  // joining anything new from here, backend enforces this too, this is
  // just the frontend making the reason visible instead of a confusing 400
  const alreadyBusy = queueActive || !!currentMatch;

  // immediate cooldown warning the moment the modal opens — previously this
  // only surfaced after selecting a tier, clicking "Find Opponent," and
  // getting rejected. If cooldown is already known (from session recovery or
  // an earlier rejection this session), tell them right away instead of
  // making them discover it by failing an action first.
  useEffect(() => {
    if (cooldownRemaining > 0) {
      toast.error(
        `You're on cooldown for ${cooldownRemaining}s — this happens after missing a previous match confirmation.`,
      );
    }
  },[])



  // ticks down the SHARED store value now — this is the single source of
  // truth cooldown, not a local copy that only Modal.tsx knows about
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const interval = setInterval(() => {
      setCooldownRemaining(Math.max(0, cooldownRemaining - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownRemaining, setCooldownRemaining]);

  const handlePrimaryAction = async () => {
    if (!selectedTier || isJoining || alreadyBusy) return; // blocks a second click immediately — no network round trip needed to stop it

    if (info.isTeam) {
      // create lobby later
    } else {
      setIsJoining(true);
      try {
        const response = await api.post("/api/queue/join", {
          format,
          stake: selectedTier.gk,
        });

        const estimatedWait = response.data.data.estimatedWait;
        startQueue(format, selectedTier.gk, estimatedWait);
        onClose();
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const data = error.response?.data;
          // backend says "you're on cooldown" — write to the shared store value,
          // not a local one, so this stays in sync everywhere else too
          if (data?.data?.cooldownRemaining) {
            setCooldownRemaining(data.data.cooldownRemaining);
          }



           if (data?.data?.reason === "already_in_queue") {
            toast.error("You're already searching for a match.");
          } else if (data?.data?.reason === "already_in_match") {
            toast.error("You already have a match awaiting confirmation.");
          } else {
            toast.error(data?.message || "Couldn't join queue");
          }

        } else {
          toast.error("Something went wrong");
        }
      } finally {
        setIsJoining(false);
      }
    }
  };

   const primaryLabel = () => {
    if (cooldownRemaining > 0) return `Wait ${cooldownRemaining}s`;
    if (alreadyBusy) return "Already in queue";
    if (isJoining) return "Joining...";
    return info.isTeam ? "Create Lobby" : "Find Opponent";
  };

   return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
 
      <motion.div
        key="modal"
        className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-[#0D1526] border-t border-gray-200 dark:border-white/10 rounded-t-2xl px-5 pt-4 pb-8 sm:inset-0 sm:m-auto sm:rounded-2xl sm:max-w-md sm:h-fit sm:border"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
      >
        <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-white/20 mx-auto mb-4 sm:hidden" />
 
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="text-purple-600 dark:text-purple-400">{iconMap[info.iconName]}</span>
            <h3
              className="font-extrabold text-gray-900 dark:text-white text-base leading-none"
              style={{ fontFamily: "var(--font-epilogue)" }}
            >
              {info.label}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 dark:text-white/40 hover:text-gray-700 dark:hover:text-white transition-colors p-1 rounded-lg"
          >
            <IoClose size={20} />
          </button>
        </div>
 
        <p className="text-xs text-gray-500 dark:text-white/40 mb-4 pl-6">{info.tagline}</p>
 
        {/* inline "already busy" banner — a clearer, always-visible reason
            rather than only surfacing via a toast after a failed click */}
        {alreadyBusy && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
            You're already {currentMatch ? "in a match" : "searching for a match"}. Leave your
            current queue before joining another.
          </div>
        )}
 
        <div className="space-y-2 mb-4">
          {tiers.map((tier, i) => {
            const isSelected = selectedTierIndex === i;
            const tierPrize = getPrizePool(tier.gk, tier.platformFee, info.playerCount);
 
            return (
              <motion.button
                key={i}
                onClick={() => setSelectedTierIndex(i)}
                whileTap={{ scale: 0.98 }}
                disabled={alreadyBusy}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${
                  isSelected
                    ? "border-purple-500 bg-purple-50 dark:bg-purple-500/10"
                    : "border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 hover:border-purple-300 dark:hover:border-white/20"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`text-[9px] sm:text-[10px] font-extrabold px-2 py-1 rounded-md tracking-wider ${
                      isSelected
                        ? "bg-purple-600 text-white"
                        : "bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-white/50"
                    }`}
                  >
                    GK
                  </span>
                  <span
                    className={`font-bold text-xs sm:text-sm ${
                      isSelected ? "text-gray-900 dark:text-white" : "text-gray-600 dark:text-white/70"
                    }`}
                  >
                    {tier.gk.toLocaleString()} GK
                  </span>
                </div>
 
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 dark:text-white/40">
                    ≈ ₦{tier.naira.toLocaleString()}
                  </span>
 
                  {!isSelected && (
                    <div className="flex items-center gap-1">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
                      </span>
                      <span className="text-[11px] text-gray-400 dark:text-white/30">
                        {tier.active} playing
                      </span>
                    </div>
                  )}
 
                  {isSelected && (
                    <motion.span
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-xs font-bold text-purple-600 dark:text-purple-300"
                    >
                      Win {tierPrize.toLocaleString()} GK
                    </motion.span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
 
        <AnimatePresence>
          {prizePool && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-5 px-4 py-3 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 flex items-center gap-2"
            >
              <HiLightningBolt className="text-purple-500 shrink-0" size={14} />
              {info.isTeam ? (
                <p className="text-xs text-gray-600 dark:text-white/60 leading-relaxed">
                  Total prize pool:{" "}
                  <span className="text-purple-600 dark:text-purple-300 font-bold">
                    {prizePool.toLocaleString()} GK
                  </span>{" "}
                  — split by match performance
                </p>
              ) : (
                <p className="text-xs text-gray-600 dark:text-white/60 leading-relaxed">
                  Winner takes{" "}
                  <span className="text-purple-600 dark:text-purple-300 font-bold">
                    {prizePool.toLocaleString()} GK
                  </span>
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
 
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            disabled={selectedTierIndex === null || isJoining || cooldownRemaining > 0 || alreadyBusy}
            className={`w-full py-3.5 rounded-xl font-bold text-sm text-white transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed ${
              cooldownRemaining > 0
                ? "bg-red-600 animate-pulse"
                : "kaown-gradient"
            }`}
            onClick={handlePrimaryAction}
          >
            {primaryLabel()}
          </button>
          <button
            disabled={selectedTierIndex === null || alreadyBusy}
            className="w-full py-3.5 rounded-xl font-bold text-sm border border-purple-500 text-purple-600 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Create Private Lobby
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}