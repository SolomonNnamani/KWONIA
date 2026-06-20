"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { IoClose } from "react-icons/io5";
import { HiLightningBolt } from "react-icons/hi";
import { useQueueStore } from "@/store/play/queueStore";
import MatchFoundModal from "./MatchFoundModal.tsx";

export default function QueueBanner() {
  const {
    queueActive,
    queueFormat,
    queueStake,
    queueStartedAt,
    estimatedWait,
    activePlayers,
    matchFound,
    stopQueue,
    setMatchFound
  } = useQueueStore();

  const [elapsed, setElapsed] = useState(0);
  const modalOpen = matchFound

  useEffect(() => {
    if (!queueActive || !queueStartedAt) return;

    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - queueStartedAt) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [queueActive, queueStartedAt]);

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");

  useEffect(() => {
  if (!queueActive) return;

  const timeout = setTimeout(() => {
    setMatchFound(true);
  }, 10000);

  return () => clearTimeout(timeout);
}, [queueActive, setMatchFound]);

  return (
    <AnimatePresence>
      {queueActive && (
        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 80 }}
          transition={{ type: "spring", damping: 22 }}
          className="fixed top-5 left-1/2 -translate-x-1/2 z-999 w-[95%] max-w-md"
        >
          <div className="flex items-center justify-between gap-4 rounded-full border border-purple-500/40 bg-[#0A0A0A] px-4 py-3 shadow-[0_0_20px_rgba(108,34,212,0.25)]">
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-600">
                <HiLightningBolt size={14} className="text-white" />
              </div>

              <div>
                <p className="text-sm font-semibold text-white">
                  {queueFormat} • {queueStake} GK
                </p>

               <p
  className={`text-xs ${
    matchFound
      ? "text-green-400 font-bold"
      : "text-white/50 animate-pulse"
  }`}
>
  {matchFound
    ? "Match Found!"
    : "Searching for opponent..."}
</p>

               <p className="text-[10px] text-purple-300">
  {matchFound
    ? "Preparing match..."
    : `~${estimatedWait}s wait • ${activePlayers} active`}
</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-sm font-mono text-green-400">
                {minutes}:{seconds}
              </span>

              <button
                onClick={stopQueue}
                className="rounded-full p-1 text-white/50 transition hover:text-white"
              >
                <IoClose size={18} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
