"use client";
import { usePing } from "@/hooks/usePing";
import Image from "next/image";
import { motion } from "motion/react";
import Modal from "./Modal";
import { useMatchStore } from "@/store/play/matchStore";
import { useQueueStore } from "@/store/play/queueStore";

export default function Play() {
  const { ms, quality } = usePing();
  const {
    formats,
    selectedFormat,
    isLoading,
    error,
    setFormats,
    setSelectedFormat,
    setIsLoading,
    setError,
    setSelectedTierIndex,
  } = useMatchStore();

  // block picking a new format while already searching or holding a match —
  // backend rejects this too, this just makes the reason visible upfront
  // instead of the player discovering it via a failed click
  const alreadyBusy = useQueueStore(
    (state) => state.queueActive || !!state.currentMatch,
  );

  // WS connect/disconnect + message handler wiring moved to AuthInitializer —
  // this component used to open/close the socket itself, which meant a player
  // navigating away from /play mid-search stopped receiving MATCH_FOUND until
  // they came back. The socket is now owned at (app)/layout.tsx level instead,
  // so it stays alive across every route under (app).

  /* useEffect(() => {
    const fetchFormats = async () => {
      setIsLoading(true);
      try {
        const res = await api("/api/formats");
        if (!res.ok) throw new Error("Failed to load");
        const data = await res.json();
        setFormats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      }
    };

    fetchFormats();
  }, [setFormats, setIsLoading, setError]);*/

  return (
    <div className="relative min-h-screen px-4 py-6 bg-white dark:bg-[#0B1120] pb-40 sm:pb-20 ">
      {/* Connection indicator */}
      <div
        className="absolute top-5 right-5 flex items-center gap-1.5"
        style={{ color: quality.color }}
      >
        <span className="text-sm">{quality.icon}</span>
        <span className="text-[11px] font-medium tabular-nums">
          {ms !== null ? `${ms}ms` : "--"}
        </span>
      </div>

      {/* Page Header */}
      <div className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-purple-600 dark:text-purple-400 mb-1">
          Arena
        </p>
        <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
          Choose Your Battle
        </h2>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
          Pick a format, set your stakes, find your opponent.
        </p>
      </div>

      {/* Format Cards */}
      {alreadyBusy && (
        <p className="mb-4 text-xs font-medium text-amber-500 dark:text-amber-400">
          You're already searching or in a match — leave your current queue to
          pick a new format.
        </p>
      )}
      <div className="flex flex-col gap-4 md:flex-row">
        {formats.map((format, i) => (
          <motion.div
            key={format.id}
            onClick={() => {
              if (alreadyBusy) return;
              setSelectedFormat(format.formatKey);
            }}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: alreadyBusy ? 0.4 : 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.35, ease: "easeOut" }}
            whileHover={alreadyBusy ? {} : { scale: 1.025 }}
            whileTap={alreadyBusy ? {} : { scale: 0.98 }}
            className={`relative w-full h-72 rounded-2xl overflow-hidden group bg-gradient-to-br from-purple-900 via-[#0B1120] to-purple-950 ${
              alreadyBusy ? "cursor-not-allowed" : "cursor-pointer"
            }`}
          >
            {/* BG Image */}
            <Image
              src={format.image}
              alt={format.type}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              priority
              unoptimized
            />

            {/* Gradient overlay — stronger at bottom for readability */}
            <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/40 to-black/10" />

            {/* Purple tint on hover — gives the KAOWN brand feel */}
            <div className="absolute inset-0 bg-purple-900/0 group-hover:bg-purple-900/20 transition-colors duration-300" />

            {/* Format type badge — top left */}
            <span className="absolute top-3 left-3 text-[10px]   font-bold  uppercase text-white/80 kaown-gradient backdrop-blur-sm border border-white/10 px-2.5  py-1 rounded-sm">
              {format.type}
            </span>

            {/* Active players — top right, only if meaningful */}
            {format.totalplayers >= 100 && (
              <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/40 backdrop-blur-sm border border-white/10 px-2.5 py-1 rounded-sm">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
                </span>
                <span className="text-[10px] text-white/70 font-medium">
                  {format.totalplayers.toLocaleString()} active
                </span>
              </div>
            )}

            {/* Bottom content */}
            <div className="absolute bottom-0 left-0 right-0 p-4">
              <h3 className="text-xl font-extrabold text-white leading-tight mb-1">
                {format.label}
              </h3>
              <p className="text-xs text-white/60 leading-snug mb-3">
                {format.text}
              </p>

              {/* CTA hint */}
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-300 uppercase tracking-wider">
                Select format →
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Modal */}
      {selectedFormat && (
        <Modal
          format={selectedFormat}
          onClose={() => {
            setSelectedTierIndex(null); // reset tier selection
            setSelectedFormat(null);
          }}
        />
      )}
    </div>
  );
}
