"use client";

import { motion, AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { useQueueStore } from "@/store/play/queueStore";



export default function MatchFoundModal() {
  const [countdown, setCountdown] = useState(15);
  const { matchFound } = useQueueStore()

   

  

  useEffect(() => {
    if (!matchFound) return;

    setCountdown(15);

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [matchFound]);

  if (!matchFound) return null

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
                <div className="h-20 w-20 rounded-full bg-purple-600/30 border border-purple-500" />
                <p className="mt-3 text-white font-semibold">
                  You
                </p>
              </div>

              <h1
                className="text-5xl font-black text-[#F5A623]"
                style={{
                  fontFamily: "var(--font-epilogue)",
                }}
              >
                VS
              </h1>

              <div className="flex flex-col items-center">
                <div className="h-20 w-20 rounded-full bg-white/10 border border-white/10" />
                <p className="mt-3 text-white/70 font-semibold">
                  Opponent
                </p>
              </div>
            </div>

            {/* Countdown */}
            <div className="mt-12 flex flex-col items-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-purple-500">
                <span className="text-3xl font-bold text-white">
                  {countdown}
                </span>
              </div>

              <p className="mt-3 text-white/50 text-sm">
                Waiting for confirmation
              </p>
            </div>

            {/* Accept */}
            <button className="mt-12 w-full max-w-sm rounded-xl py-4 font-bold text-white kaown-gradient">
              Accept Match
            </button>
          </div>
        </motion.div>
      
    </AnimatePresence>
  );
}