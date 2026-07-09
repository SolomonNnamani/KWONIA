"use client";

import { useEffect, useState, useLayoutEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { IoClose } from "react-icons/io5";
import { FaCrown } from "react-icons/fa";
import { useQueueStore } from "@/store/play/queueStore";

const RADIUS = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function QueueBanner() {
  const {
    queueActive,
    queueFormat,
    queueStake,
    queueStartedAt,
    estimatedWait,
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
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [queueActive, queueStartedAt]);

  const elapsed =
    queueActive && queueStartedAt
      ? Math.max(0, Math.floor((now - queueStartedAt) / 1000))
      : 0;

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");

  function formatSeconds(totalSeconds: number) {
    const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const s = String(totalSeconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  const progress = estimatedWait > 0 ? Math.min(elapsed / estimatedWait, 1) : 0;
  const dashOffset = CIRCUMFERENCE * (1 - progress);

  const handleLeave = async () => {
    if (isLeaving) return;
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
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ duration: 0.3 }}
          className="fixed top-5 left-1/2 z-[999] w-[80%] max-w-md -translate-x-1/2"
        >
          <div
            className="relative overflow-hidden border border-[#6C22D4]/30 bg-[#080808]/95 backdrop-blur-xl drop-shadow-[0_0_35px_rgba(108,34,212,0.35)]"
            style={{
              clipPath:
                "polygon(18px 0%,calc(100% - 18px) 0%,100% 50%,calc(100% - 18px) 100%,18px 100%,0% 50%)",
            }}
          >
            <div className="absolute left-0 top-0 h-full w-[3px] bg-gradient-to-b from-[#6C22D4] via-[#D6B44A] to-[#6C22D4]" />

            <video
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40"
              style={{ filter: "brightness(.75) saturate(1.25)" }}
            >
              <source src="/queuebanner/queue_4.mp4" type="video/mp4" />
            </video>

            <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-black/30" />
            <div className="absolute inset-0 bg-black/15" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(108,34,212,.12),transparent_70%)]" />
            <div className="absolute top-0 left-0 h-[2px] w-full bg-gradient-to-r from-transparent via-[#8B5CF6] to-transparent" />

            <div className="relative flex items-center justify-center gap-5 px-5 py-2">
              {/* gold dial: rotating ring (decorative) + progress arc (functional) + static crown + ticking timer */}
              <div className="relative h-8 w-8 shrink-0">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 rounded-full border border-dashed border-[#D6B44A]/50"
                />

                <svg
                  className="absolute inset-0 h-full w-full -rotate-90"
                  viewBox="0 0 48 48"
                >
                  <circle
                    cx="24"
                    cy="24"
                    r={RADIUS}
                    fill="none"
                    stroke="rgba(214,180,74,0.15)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r={RADIUS}
                    fill="none"
                    stroke="#FFD84D"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                    style={{ transition: "stroke-dashoffset 1s linear" }}
                  />
                </svg>

                {/* static crown badge — doesn't rotate with the ring */}
                <div className="absolute -top-1.5 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-[#D6B44A]/60 bg-[#0A0A0A]">
                  <FaCrown size={8} className="text-[#FFD84D]" />
                </div>

                {/* ticking elapsed timer, centered, static */}
                <div className="absolute inset-0 flex items-center justify-center">
                   <p className="timer text-[7px] font-semibol  text-[#FFD84D]">
                  {formatSeconds(estimatedWait)}
                </p>


                 
                </div>
              </div>

              {/* estimated wait — restored */}
              <div className="flex flex-col items-center">
                <p className="text-[7.5px] tracking-wide font-medium uppercase  text-white poppins">
                  Finding OPPONENTS...
                </p>
                <p className="timer text-[11px] font-semibold tracking-wider leading-none text-[#C59BFF] drop-shadow-[0_0_6px_rgba(255,216,77,0.6)]">
                    {minutes}:{seconds}
                  </p>
              </div>

              {/* format + stake */}
              <div className="flex shrink-0 flex-col items-center leading-none">
               <span className="mt-1 text-[9px] font-semibold text-[#FFD84D]">
                  {queueStake} GK
                </span>
              
                <span className="rounded-sm bg-[#6C22D4]/30 px-1.5 py-[1px] text-[8px] font-bold uppercase tracking-wide text-[#C59BFF]  ">
                  {queueFormat}
                </span>


               
              </div>

              {/* close */}
              <button
                onClick={handleLeave}
                disabled={isLeaving}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/40 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
              >
                <IoClose size={13} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}