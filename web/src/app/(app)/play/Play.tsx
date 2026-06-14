"use client";
import { useState } from "react";
import { usePing } from "@/hooks/usePing";
import Image from "next/image";
import { FaUser, FaUserFriends, FaUsers } from "react-icons/fa";
import { motion } from "motion/react";
import Modal from "./Modal";


const formatBox = [
  {
    id: 1,
    formatKey: "1v1",
    label: "1v1 Showdown",
    type: "Head-to-Head",
    text: "Ultimate single combat. Test your knowledge against one opponent",
    icon: <FaUser />,
    totalplayers: 125,
    image: "/1v1_bg.png",
  },
  {
    id: 2,
    formatKey: "2v2",
    label: "2v2 Team Battle",
    type: "Team Competition",
    text: "Collaborate with a teammate to dominate the trivia arena",
    icon: <FaUserFriends />,
    totalplayers: 1234,
    image: "/2v2_bg.png",
  },
  {
    id: 3,
    formatKey: "5v5",
    label: "5v5 Squad War",
    type: "Squad Warfare",
    text: "Lead your squad to victory in the ultimate team trivia championship",
    icon: <FaUsers />,
    totalplayers: 2254,
    image: "/5v5_bg.png",
  },
];

export default function Play() {
  const { ms, quality } = usePing();
  const [selectedFormat, setSelectedFormat] = useState<"1v1" | "2v2" | "5v5" | null>(null)

  return (
    <div className="relative  px-5 py-6 ">
      {/* Connection indicator */}
      <div
        className="absolute top-4 right-5 flex items-center gap-1"
        style={{ color: quality.color }}
      >
        <span>{quality.icon}</span>
        <span className="text-xs">{ms !== null ? `${ms}ms` : "--"}</span>
      </div>

      {/* Header */}
      <div className="space-y-1 mb-8">
        <h2 className="text-2xl font-bold">Play</h2>
        <p className="text-sm text-gray-400">
          Choose your competition format and stakes
        </p>
      </div>

      {/* Format Cards */}
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-widest text-gray-400 mb-4">
          Choose Format
        </h3>

        <div className="flex flex-col gap-5 sm:flex-row">
          {formatBox.map((format) => (
            <motion.div
              key={format.id}
              whileHover={{ scale: 1.02 }}
             onClick={() => setSelectedFormat(format.formatKey as "1v1" | "2v2" | "5v5")}
              className="relative w-full h-64 rounded-xl overflow-hidden cursor-pointer border border-white/10"
            >
              {/* Background image */}
              <Image
                src={format.image}
                alt={format.type}
                fill
                className="object-cover"
                priority
                unoptimized
              />

              {/* Dark gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

              {/* Top label */}
              <span className="absolute top-3 left-3 text-xs font-semibold tracking-wider uppercase text-white/70 bg-white/10 px-2 py-1 rounded-full">
                {format.type}
              </span>

              {/* Bottom content */}
              <div className="absolute bottom-0 left-0 right-0 p-4 space-y-1">
                <h2 className="text-lg font-bold text-white">{format.label}</h2>
                <p className="text-xs text-white/70 leading-snug">
                  {format.text}
                </p>

                <div className="flex items-center gap-1 pt-1 text-white/50 text-xs">
                  <span>{format.icon}</span>
                  <span>{format.totalplayers.toLocaleString()} active</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

{selectedFormat && (
  <Modal format={selectedFormat} onClose={() => setSelectedFormat(null)} />
)}
    </div>
  );
}
