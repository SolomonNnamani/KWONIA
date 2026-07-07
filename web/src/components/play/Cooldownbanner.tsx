"use client";

import { motion, AnimatePresence } from "motion/react";
import { useCooldownRemaining } from "@/store/play/queueStore";

export default function CooldownBanner() {
  const remaining = useCooldownRemaining();

  if (remaining <= 0) return null;

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="fixed top-5 left-1/2 -translate-x-1/2 z-998 w-[95%] max-w-md"
      >
        <div className="flex items-center justify-between gap-4 rounded-full border border-red-500/40 bg-[#0A0A0A] px-4 py-3 shadow-[0_0_20px_rgba(220,38,38,0.25)]">
          <div>
            <p className="text-sm font-semibold text-red-400">On Cooldown</p>
            <p className="text-[10px] text-white/50">Missed a match confirmation</p>
          </div>
          <span className="text-sm font-mono text-red-400">
            {minutes}:{seconds}
          </span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}