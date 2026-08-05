"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { IoClose } from "react-icons/io5";
import { FaUser, FaUserFriends, FaUsers } from "react-icons/fa";
import { GiTicket, GiPadlock, GiShieldEchoes, GiSandsOfTime } from "react-icons/gi";
import { useMatchStore } from "@/store/play/matchStore";
import type { FormatKey } from "@/store/play/matchStore";
import { useRouter } from "next/navigation";
import { useQueueStore, useCooldownRemaining } from "@/store/play/queueStore";
import api from "@/lib/axios";
import { toast } from "sonner";
import axios from "axios";

// ─── Icon Map ─────────────────────────────────────────────────────────────────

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

// Rajdhani gives numerals a scoreboard/ticket-counter character a generic
// sans or mono can't. Load it via next/font/google in your root layout:
//   import { Rajdhani } from "next/font/google";
//   const rajdhani = Rajdhani({ subsets: ["latin"], weight: ["600","700"], variable: "--font-rajdhani" });
// then swap this inline fontFamily for `var(--font-rajdhani)`.
const numeralFont = { fontFamily: "'Rajdhani', 'Inter', sans-serif" };

interface ModalProps {
  format: FormatKey;
  onClose: () => void;
}

export default function TicketModal({ format, onClose }: ModalProps) {
  const [isJoining, setIsJoining] = useState(false);
  const router = useRouter();

  const { startQueue, setCooldownExpiresAt, queueActive, currentMatch } = useQueueStore();
  const cooldownRemaining = useCooldownRemaining();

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

  const alreadyBusy = queueActive || !!currentMatch;

  const handlePrimaryAction = async () => {
    if (!selectedTier || isJoining || alreadyBusy) return;

    if (info.isTeam) {
      // create lobby later
    } else {
      setIsJoining(true);
      try {
        const response = await api.post("/api/queue/join", {
          format,
          stake: selectedTier.gk,
        });

        const { estimatedWait, joinedAt } = response.data.data;
        startQueue(format, selectedTier.gk, estimatedWait, joinedAt);
        onClose();
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const data = error.response?.data;
          if (data?.data?.cooldownExpiresAt) {
            setCooldownExpiresAt(data.data.cooldownExpiresAt);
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

  const primaryIcon = () => {
    if (cooldownRemaining > 0) return <GiPadlock />;
    if (alreadyBusy) return <GiShieldEchoes />;
    if (isJoining) return <GiSandsOfTime className="animate-spin" />;
    return <GiTicket />;
  };

  return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />

      <motion.div
        key="modal"
        className="fixed inset-x-0 bottom-0 z-50 flex flex-col bg-[#0A0E14] rounded-t-[20px] max-h-[88vh]
          sm:inset-0 sm:m-auto sm:max-w-lg sm:h-fit sm:max-h-[85vh] sm:rounded-2xl sm:border sm:border-white/10 overflow-hidden"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
      >
        {/* mobile drag handle */}
        <div className="shrink-0 pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-white/15 mx-auto" />
        </div>

        {/* ─── Header (fixed) ─── */}
         <div className="shrink-0 flex items-center justify-between gap-3 px-5 pt-2 pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="relative w-10 h-10 shrink-0 rotate-45 flex items-center justify-center border border-purple-400/40 bg-purple-400/10"
              style={{ filter: "drop-shadow(0 0 6px rgba(45,212,191,0.35))" }}
            >
              <span className="-rotate-45 text-amber-300/70 text-base">{iconMap[info.iconName]}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  style={numeralFont}
                  className="text-white font-bold text-lg sm:text-xl tracking-wide uppercase leading-none"
                >
                  {info.label}
                </h3>
                
              </div>
              <p className="text-[11px] text-white/35 mt-1 truncate">{info.tagline}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 text-white/40 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
          >
            <IoClose size={20} />
          </button>
        </div>

        {/* ─── Status banners (fixed, above the scroll area) ─── */}
        {(alreadyBusy || cooldownRemaining > 0 || error) && (
          <div className="shrink-0 px-5 pt-3 space-y-2">
            {alreadyBusy && (
              <div className="flex items-center gap-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2">
                <GiShieldEchoes className="text-amber-400 shrink-0" size={14} />
                <p className="text-[11px] text-amber-200/90 leading-snug">
                  <span className="font-bold uppercase tracking-wide">Locked — </span>
                  already {currentMatch ? "in a match" : "searching"}. Leave your current queue first.
                </p>
              </div>
            )}
            {cooldownRemaining > 0 && (
              <div className="flex items-center gap-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2">
                <GiPadlock className="text-rose-400 shrink-0" size={14} />
                <p className="text-[11px] text-rose-200/90 flex-1">Cooldown from a missed confirmation.</p>
                <span className="font-bold text-rose-300 text-xs tabular-nums">{cooldownRemaining}s</span>
              </div>
            )}
            {error && (
              <div className="flex items-center gap-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2">
                <p className="text-[11px] text-rose-200/90">
                  <span className="font-bold uppercase tracking-wide">Error — </span>
                  {error}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── Tier list — the only scrolling region ─── */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/30 mb-1">
            Choose your entry
          </p>

          {isLoading &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[76px] rounded-xl bg-white/[0.03] animate-pulse" />
            ))}

          {!isLoading &&
            tiers.map((tier, i) => {
              const isSelected = selectedTierIndex === i;
              const tierPrize = getPrizePool(tier.gk, tier.platformFee, info.playerCount);

              return (
                <button
                  key={i}
                  onClick={() => setSelectedTierIndex(i)}
                  disabled={alreadyBusy}
                  className={`relative w-full flex rounded-xl border text-left transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                    isSelected
                      ? "border-purple-500/50 bg-purple-500/[0.06]"
                      : "border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04]"
                  }`}
                >
                  {/* stake side */}
                  <div className="flex-1 min-w-0 flex flex-col items-start px-4 py-3">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">
                      HEAD TO HEAD
                    </span>
                    <span style={numeralFont} className="font-bold text-xl text-white leading-none mt-1">
                      {tier.gk.toLocaleString()}{" "}
                      <span className="text-xs font-semibold text-white/30 tracking-wider">GK</span>
                    </span>
                    <div className="flex items-center gap-1.5 mt-2 min-w-0">
                      <span className="relative flex h-1.5 w-1.5 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-400" />
                      </span>
                      <span className="text-[10px] text-purple-300/80 truncate">
                        {tier.active} playing · ≈ ₦{tier.naira.toLocaleString()} entry
                      </span>
                    </div>
                  </div>

                  {/* perforation */}
                  <div className="relative w-4 shrink-0">
                    <span className="absolute inset-y-2.5 left-1/2 border-l border-dashed border-white/15" />
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#0A0E14]" />
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#0A0E14]" />
                  </div>

                  {/* prize stub */}
                  <div className="w-[84px] sm:w-[96px] shrink-0 flex flex-col items-center justify-center px-2 py-3 bg-amber-400/[0.07] rounded-r-xl">
                    <span className="text-[8px] font-bold uppercase tracking-widest text-amber-300/70">
                      Prize
                    </span>
                    <span
                      style={numeralFont}
                      className="font-bold text-base text-amber-300 leading-none mt-1 text-center"
                    >
                      {tierPrize.toLocaleString()}
                    </span>
                    <span className="text-[8px] text-amber-300/50 tracking-wide">GK</span>
                  </div>

                  {isSelected && (
                    <motion.span
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: -12 }}
                      className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-purple-500 text-[#0A0E14] flex items-center justify-center border-2 border-[#0A0E14]"
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
                        <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </motion.span>
                  )}
                </button>
              );
            })}
        </div>

        {/* ─── Footer (fixed — payout + actions always reachable) ─── */}
        <div className="shrink-0 border-t border-white/[0.06] bg-[#0A0E14] px-5 pt-3.5 pb-5 sm:pb-4">
          <AnimatePresence>
            {selectedTier && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 mb-2">
                  <div className="relative w-8 h-8 shrink-0 rotate-45 flex items-center justify-center border border-purple-400/40 bg-purple-600/10">
                    <span className="-rotate-45 text-amber-300/70 text-xs">{iconMap[info.iconName]}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/30">Your ticket</p>
                    <p style={numeralFont} className="text-white font-bold text-xs md:text-md leading-tight mt-0.5 truncate">
                      {info.label} · {selectedTier.gk.toLocaleString()} GK · ≈ ₦{selectedTier.naira.toLocaleString()}
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-white/30 leading-snug mb-3 px-0.5">
                 ⚠️ Match Tip: Failing to confirm in time triggers a temporary matchmaking cooldown.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              disabled={selectedTierIndex === null || isJoining || cooldownRemaining > 0 || alreadyBusy}
              onClick={handlePrimaryAction}
              className={`w-full py-3.5 rounded-xl flex items-center justify-center gap-2 font-bold text-sm uppercase tracking-wide text-[#0A0E14] transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0E14] focus-visible:ring-amber-300 ${
                cooldownRemaining > 0 ? "bg-rose-400" : "bg-amber-400 hover:bg-amber-300"
              }`}
            >
              {primaryIcon()}
              {primaryLabel()}
            </button>
            <button
              disabled={selectedTierIndex === null || alreadyBusy}
              className="w-full py-3.5 rounded-xl font-bold text-sm uppercase tracking-wide border border-purple-500/40 text-purple-600 hover:bg-teal-400/10 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0E14] focus-visible:ring-teal-400"
            >
              Private Lobby
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}