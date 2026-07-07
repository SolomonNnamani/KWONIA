"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { useQueueStore } from "@/store/play/queueStore";

const CHECK_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes
const AUTO_LEAVE_MS = 30 * 1000; // 30 seconds to respond before auto-leaving

// "Still searching?" check-in — recurs every 3 minutes the queue stays
// active, not just once. queueStartedAt is now sourced from the real
// backend joinedAt (see queueStore), so this fires at the correct real
// elapsed time even if the player refreshed partway through their search.
export default function QueueTimeoutPrompt() {
  const queueActive = useQueueStore((state) => state.queueActive);
  const queueStartedAt = useQueueStore((state) => state.queueStartedAt);
  const currentMatch = useQueueStore((state) => state.currentMatch);
  const stopQueue = useQueueStore((state) => state.stopQueue);

  const [showPrompt, setShowPrompt] = useState(false);
  const [autoLeaveRemaining, setAutoLeaveRemaining] = useState(AUTO_LEAVE_MS / 1000);

  // the next 3-minute check is measured from here — resets on a fresh queue
  // session, and re-arms on "Continue Searching" so this can recur
  const lastCheckpointRef = useRef<number | null>(null);
  const autoLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoLeaveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!queueActive || !queueStartedAt) {
      lastCheckpointRef.current = null;
      setShowPrompt(false);
      return;
    }
    lastCheckpointRef.current = queueStartedAt;
  }, [queueActive, queueStartedAt]);

  // a match being found while this is showing makes it stale — dismiss it,
  // MatchFoundModal takes over from here
  useEffect(() => {
    if (currentMatch && showPrompt) {
      setShowPrompt(false);
    }
  }, [currentMatch, showPrompt]);

  useEffect(() => {
    if (!queueActive || !queueStartedAt) return;

    const interval = setInterval(() => {
      if (showPrompt) return;
      const checkpoint = lastCheckpointRef.current ?? queueStartedAt;
      if (Date.now() - checkpoint >= CHECK_INTERVAL_MS) {
        setShowPrompt(true);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [queueActive, queueStartedAt, showPrompt]);

  useEffect(() => {
    if (!showPrompt) {
      if (autoLeaveTimerRef.current) clearTimeout(autoLeaveTimerRef.current);
      if (autoLeaveIntervalRef.current) clearInterval(autoLeaveIntervalRef.current);
      setAutoLeaveRemaining(AUTO_LEAVE_MS / 1000);
      return;
    }

    const deadline = Date.now() + AUTO_LEAVE_MS;

    autoLeaveIntervalRef.current = setInterval(() => {
      setAutoLeaveRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 1000);

    autoLeaveTimerRef.current = setTimeout(() => {
      toast("Left queue after no response.");
      setShowPrompt(false);
      stopQueue();
    }, AUTO_LEAVE_MS);

    return () => {
      if (autoLeaveTimerRef.current) clearTimeout(autoLeaveTimerRef.current);
      if (autoLeaveIntervalRef.current) clearInterval(autoLeaveIntervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPrompt]);

  const handleContinue = () => {
    lastCheckpointRef.current = Date.now(); // re-arm for another 3 minutes
    setShowPrompt(false);
  };

  const handleLeave = () => {
    setShowPrompt(false);
    stopQueue();
  };

  if (!showPrompt) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-1050 flex items-center justify-center bg-black/80 px-6"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full max-w-sm rounded-2xl border border-purple-500/30 bg-[#0D1526] p-6 text-center"
        >
          <h3 className="mb-2 text-lg font-bold text-white">Still searching...</h3>
          <p className="mb-2 text-sm text-white/60 leading-relaxed">
            We haven't found an opponent yet. Keep searching?
          </p>
          <p className="mb-6 text-xs text-white/40">
            Leaving automatically in {autoLeaveRemaining}s if no response.
          </p>

          <div className="flex gap-3">
            <button
              onClick={handleLeave}
              className="flex-1 rounded-xl border border-white/10 py-3 text-sm font-semibold text-white/70 transition hover:bg-white/5"
            >
              Leave Queue
            </button>
            <button
              onClick={handleContinue}
              className="flex-1 rounded-xl py-3 text-sm font-bold text-white kaown-gradient"
            >
              Continue Searching
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}