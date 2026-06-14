"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "motion/react"
import { IoClose } from "react-icons/io5"
import { FaUser, FaUserFriends, FaUsers } from "react-icons/fa"

// ─── Types ───────────────────────────────────────────────────────────────────

type FormatKey = "1v1" | "2v2" | "5v5"

interface EntryTier {
  gk: number
  naira: number
  platformFee: number // e.g. 0.15 = 15%
 active: number
}

interface ModalProps {
  format: FormatKey
  onClose: () => void
}

// ─── Fee Config (will come from DB later) ────────────────────────────────────

const entryTiers: Record<FormatKey, EntryTier[]> = {
  "1v1": [
    { gk: 500,   naira: 200,  platformFee: 0.15,  active: 58},
    { gk: 1250,  naira: 500,  platformFee: 0.12,  active: 34},
    { gk: 2500,  naira: 1000, platformFee: 0.10,  active: 19},
    { gk: 7500,  naira: 3000, platformFee: 0.08,  active: 9 },
    { gk: 12500, naira: 5000, platformFee: 0.07,  active: 5 },
  ],
  "2v2": [
    { gk: 1250,  naira: 500,   platformFee: 0.15, active: 100},
    { gk: 2500,  naira: 1000,  platformFee: 0.12, active: 34},
    { gk: 7500,  naira: 3000,  platformFee: 0.10, active: 19},
    { gk: 12500, naira: 5000,  platformFee: 0.08, active: 9 },
    { gk: 25000, naira: 10000, platformFee: 0.07, active: 5 },
  ],
  "5v5": [
    { gk: 2500,  naira: 1000,  platformFee: 0.12, active: 150},
    { gk: 7500,  naira: 3000,  platformFee: 0.10, active: 34},
    { gk: 12500, naira: 5000,  platformFee: 0.08, active: 19},
    { gk: 25000, naira: 10000, platformFee: 0.07, active: 9 },
    { gk: 50000, naira: 20000, platformFee: 0.05, active: 5 },
  ],
}

// ─── Format Info ─────────────────────────────────────────────────────────────

const formatInfo: Record<FormatKey, { label: string; icon: React.ReactNode; playerCount: number; isTeam: boolean }> = {
  "1v1": { label: "1v1 Showdown",    icon: <FaUser />,        playerCount: 2,  isTeam: false },
  "2v2": { label: "2v2 Team Battle", icon: <FaUserFriends />, playerCount: 4,  isTeam: true  },
  "5v5": { label: "5v5 Squad War",   icon: <FaUsers />,       playerCount: 10, isTeam: true  },
}

// ─── Prize Calculator ─────────────────────────────────────────────────────────

// Total pot = entry GK × number of players in the match
// Prize pool = total pot minus platform fee
// Example 1v1: 500 GK × 2 players = 1000 GK pot → 1000 × (1 - 0.15) = 850 GK prize
function getPrizePool(tier: EntryTier, playerCount: number): number {
  const totalPot = tier.gk * playerCount
  const prizePool = Math.floor(totalPot * (1 - tier.platformFee))
  return prizePool
}


//export this to Play.tsx....total number of players playing accross each category
export function getTotalActivePlayers(format: FormatKey): number {
  return entryTiers[format].reduce((sum, tier) => sum + tier.active, 0)
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function Modal({ format, onClose }: ModalProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  const tiers = entryTiers[format]
  const info = formatInfo[format]
  const selectedTier = selectedIndex !== null ? tiers[selectedIndex] : null
  const prizePool = selectedTier ? getPrizePool(selectedTier, info.playerCount) : null

  return (
    <AnimatePresence>
      {/* Backdrop */}
      <motion.div
      key="backdrop"
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />

      {/* Modal */}
      <motion.div
      key="modal"
        className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl bg-[#0F1729] border-t border-white/10 px-5 pt-5 pb-8 sm:inset-0 sm:m-auto sm:rounded-2xl sm:max-w-md sm:h-fit"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
      >
        {/* Mobile drag handle */}
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="text-purple-400 text-lg">{info.icon}</span>
            <div>
              <h3 className="font-bold text-white text-base leading-none">{info.label}</h3>
              <p className="text-xs text-white/40 mt-0.5">Select your entry stake</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors p-1">
            <IoClose size={20} />
          </button>
        </div>

        {/* Entry Tiers */}
        <div className="space-y-2 mb-5">
          {tiers.map((tier, i) => {
            const isSelected = selectedIndex === i
            const tierPrize = getPrizePool(tier, info.playerCount)

            return (
              <motion.button
                key={i}
                onClick={() => setSelectedIndex(i)}
                whileTap={{ scale: 0.98 }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all duration-200 ${
                  isSelected
                    ? "border-purple-500 bg-purple-500/10"
                    : "border-white/10 bg-white/5 hover:border-white/20"
                }`}
              >
                {/* Left: GK amount */}
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-bold px-2 py-1 rounded-md ${isSelected ? "bg-purple-500/30 text-purple-300" : "bg-white/10 text-white/50"}`}>
                    GK
                  </span>
                  <span className={`font-semibold text-sm ${isSelected ? "text-white" : "text-white/70"}`}>
                    {tier.gk.toLocaleString()} GK
                  </span>
                </div>

                {/* Right: naira equiv, prize on selection */}
                <div className="flex items-center gap-3">
                  <span className="text-xs text-white/40">≈ ₦{tier.naira.toLocaleString()}</span>

  {/* Pulse dot + active count */}
  <div className="flex items-center gap-1">
    <span className="relative flex h-1.5 w-1.5">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
    </span>
    <span className="text-xs text-white/30">{tier.active}</span>
  </div>
                  {isSelected && (
                    <motion.span
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-xs font-semibold text-purple-300"
                    >
                      Win {tierPrize.toLocaleString()} GK
                    </motion.span>
                  )}
                </div>
              </motion.button>
            )
          })}
        </div>

        {/* Prize Summary — only shows after selection */}
        <AnimatePresence>
          {prizePool && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-5 px-4 py-3 rounded-xl bg-white/5 border border-white/10"
            >
              {info.isTeam ? (
                <p className="text-xs text-white/50 leading-relaxed">
                  Total prize pool:{" "}
                  <span className="text-white font-semibold">{prizePool.toLocaleString()} GK</span>
                  {" "} — distributed by match performance
                </p>
              ) : (
                <p className="text-xs text-white/50 leading-relaxed">
                  Winner takes{" "}
                  <span className="text-white font-semibold">{prizePool.toLocaleString()} GK</span>
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action Buttons — disabled until a tier is selected */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            disabled={selectedIndex === null}
            className="w-full py-3 rounded-xl font-semibold text-sm text-white transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed kaown-gradient"
          >
            Find Opponent
          </button>
          <button
            disabled={selectedIndex === null}
            className="w-full py-3 rounded-xl font-semibold text-sm border border-purple-500/50 text-purple-300 hover:bg-purple-500/10 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Create Private Lobby
          </button>
        </div>

      </motion.div>
    </AnimatePresence>
  )
}