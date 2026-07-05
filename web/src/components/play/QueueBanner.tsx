"use client";

import { useEffect, useState, useLayoutEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { IoClose } from "react-icons/io5";
import { HiLightningBolt } from "react-icons/hi";
import { useQueueStore } from "@/store/play/queueStore";

 

export default function QueueBanner() {
  const {
    queueActive,
    queueFormat,
    queueStake,
    queueStartedAt,
    estimatedWait,
    currentMatch, // activePlayers no longer destructured — not used here anymore
    stopQueue,
  } = useQueueStore();

   const [now, setNow] = useState(() => Date.now());
  const [isLeaving, setIsLeaving] = useState(false);

   useLayoutEffect(() => {
    if (!queueActive || !queueStartedAt) return;
    setNow(Date.now());
  }, [queueActive, queueStartedAt]);
 
  useEffect(() => {
    if (!queueActive || !queueStartedAt) return;
 
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
 
    return () => clearInterval(interval);
  }, [queueActive, queueStartedAt]);
 
  const elapsed =
    queueActive && queueStartedAt ? Math.max(0, Math.floor((now - queueStartedAt) / 1000)) : 0;
 
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
 
 

 function formatSeconds(totalSeconds: number) {
    const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const s = String(totalSeconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

 const handleLeave = async () => {
    if (isLeaving) return; // block double-clicks while the request is in flight
    setIsLeaving(true);
    try {
      await stopQueue();
    } finally {
      setIsLeaving(false);
    }
  };

   return (
    <AnimatePresence>
      {queueActive && (
        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 80 }}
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
                    currentMatch ? "text-green-400 font-bold" : "text-white/50 animate-pulse"
                  }`}
                >
                  {currentMatch ? "Match Found!" : "Searching for opponent..."}
                </p>
 
                <p className="text-[10px] text-purple-300">
                  {currentMatch ? "Preparing match..." : `~${formatSeconds(estimatedWait)} wait`}
                </p>
              </div>
            </div>
 
            <div className="flex items-center gap-4">
              <span className="text-sm font-mono text-green-400">
                {minutes}:{seconds}
              </span>
 
              <button
                onClick={handleLeave}
                disabled={isLeaving}
                className="rounded-full p-1 text-white/50 transition hover:text-white disabled:opacity-40"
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