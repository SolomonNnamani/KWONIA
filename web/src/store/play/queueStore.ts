import { create } from "zustand";
import type { FormatKey } from "../matchStore";

interface QueueState {
  queueActive: boolean;
  queueFormat: FormatKey | null;
  queueStake: number | null;
  queueStartedAt: number | null;

  estimatedWait: number;
  activePlayers: number;

  matchFound: boolean;

  startQueue: (format: FormatKey, stake: number) => void;

  stopQueue: () => void;

  setMatchFound: (value: boolean) => void;
}

export const useQueueStore = create<QueueState>((set) => ({
  queueActive: false,
  queueFormat: null,
  queueStake: null,
  queueStartedAt: null,

  estimatedWait: 12,
  activePlayers: 241,

  matchFound: false,

  startQueue: (format, stake) =>
    set({
      queueActive: true,
      queueFormat: format,
      queueStake: stake,
      queueStartedAt: Date.now(),
      matchFound: false,
    }),

  stopQueue: () =>
    set({
      queueActive: false,
      queueFormat: null,
      queueStake: null,
      queueStartedAt: null,
      matchFound: false,
    }),

  setMatchFound: (value) =>
    set({
      matchFound: value,
    }),
}));
