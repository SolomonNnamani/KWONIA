"use client";

import { motion, AnimatePresence } from "motion/react";
import { useQueueStore } from "@/store/play/queueStore";

// Only ever triggers for match_found now — confirmed auto-resumes with no
// gate, since GK isn't charged until the post-confirmation escrow step
// (not built yet), meaning there's genuinely nothing at stake to ask about
// once both players have already entered.
export default function SessionRejoinPrompt() {
  const { pendingRejoin, acceptRejoin, declineRejoin } = useQueueStore();

  if (!pendingRejoin) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-1100 flex items-center justify-center bg-black/80 px-6"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full max-w-sm rounded-2xl border border-purple-500/30 bg-[#0D1526] p-6 text-center"
        >
          <h3 className="mb-2 text-lg font-bold text-white">You have an ongoing match</h3>
          <p className="mb-6 text-sm text-white/60 leading-relaxed">
            You still have a match waiting for confirmation. Missing it will put you on a
            cooldown before you can queue again.
          </p>

          <div className="flex gap-3">
            <button
              onClick={declineRejoin}
              className="flex-1 rounded-xl border border-white/10 py-3 text-sm font-semibold text-white/70 transition hover:bg-white/5"
            >
              No
            </button>
            <button
              onClick={acceptRejoin}
              className="flex-1 rounded-xl py-3 text-sm font-bold text-white kaown-gradient"
            >
              Yes, rejoin
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}