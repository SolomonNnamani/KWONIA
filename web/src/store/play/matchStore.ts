import { create } from "zustand";

export type FormatKey = "1v1" | "2v2" | "5v5";

export interface MatchFormat {
  id: number;
  formatKey: FormatKey;
  label: string;
  type: string;
  text: string;
  totalplayers: number;
  image: string;
}

export interface EntryTier {
  gk: number;
  naira: number;
  platformFee: number;
  active: number;
}

export interface FormatInfo {
  label: string;
  iconName: "FaUser" | "FaUserFriends" | "FaUsers";
  playerCount: number;
  isTeam: boolean;
  tagline: string;
}

const PLACEHOLDER_FORMATS: MatchFormat[] = [
  {
    id: 1,
    formatKey: "1v1",
    label: "1v1 Showdown",
    type: "Head-to-Head",
    text: "Ultimate single combat. Test your knowledge against one opponent.",
    totalplayers: 0,
    image: "/1v1_bg.png",
  },
  {
    id: 2,
    formatKey: "2v2",
    label: "2v2 Team Battle",
    type: "Team Competition",
    text: "Collaborate with a teammate to dominate the trivia arena.",
    totalplayers: 0,
    image: "/2v2_bg.png",
  },
  {
    id: 3,
    formatKey: "5v5",
    label: "5v5 Squad War",
    type: "Squad Warfare",
    text: "Lead your squad to victory in the ultimate team trivia championship.",
    totalplayers: 0,
    image: "/5v5_bg.png",
  },
];

const PLACEHOLDER_TIERS: Record<FormatKey, EntryTier[]> = {
  "1v1": [
    { gk: 500, naira: 200, platformFee: 0.15, active: 29 },
    { gk: 1250, naira: 500, platformFee: 0.12, active: 94 },
    { gk: 2500, naira: 1000, platformFee: 0.1, active: 24 },
    { gk: 7500, naira: 3000, platformFee: 0.08, active: 2 },
    { gk: 12500, naira: 5000, platformFee: 0.07, active: 5 },
  ],
  "2v2": [
    { gk: 1250, naira: 500, platformFee: 0.15, active: 109 },
    { gk: 2500, naira: 1000, platformFee: 0.12, active: 333 },
    { gk: 7500, naira: 3000, platformFee: 0.1, active: 35 },
    { gk: 12500, naira: 5000, platformFee: 0.08, active: 10 },
    { gk: 25000, naira: 10000, platformFee: 0.07, active: 45 },
  ],
  "5v5": [
    { gk: 2500, naira: 1000, platformFee: 0.12, active: 94 },
    { gk: 7500, naira: 3000, platformFee: 0.1, active: 45 },
    { gk: 12500, naira: 5000, platformFee: 0.08, active: 20 },
    { gk: 25000, naira: 10000, platformFee: 0.07, active:23 },
    { gk: 50000, naira: 20000, platformFee: 0.05, active: 10 },
  ],
};

const PLACEHOLDER_FORMAT_INFO: Record<FormatKey, FormatInfo> = {
  "1v1": {
    label: "1v1 Showdown",
    iconName: "FaUser",
    playerCount: 2,
    isTeam: false,
    tagline: "Winner takes all.",
  },
  "2v2": {
    label: "2v2 Team Battle",
    iconName: "FaUserFriends",
    playerCount: 4,
    isTeam: true,
    tagline: "Top performer earns a bonus.",
  },
  "5v5": {
    label: "5v5 Squad War",
    iconName: "FaUsers",
    playerCount: 10,
    isTeam: true,
    tagline: "MVP takes extra. Squad shares the rest.",
  },
};

interface MatchStore {
  //Main page data
  formats: MatchFormat[];

  // Modal data
  entryTiers: Record<FormatKey, EntryTier[]>;
  formatInfo: Record<FormatKey, FormatInfo>;

  selectedFormat: FormatKey | null;
  selectedTierIndex:number | null;
  isLoading: boolean;
  error: string | null;
  setFormats: (formats: MatchFormat[]) => void;
  setEntryTiers: (tiers: Record<FormatKey, EntryTier[]>) => void;
  setFormatInfo: (info: Record<FormatKey, FormatInfo>) => void;
  setSelectedFormat: (key: FormatKey | null) => void;
   setSelectedTierIndex: (index: number | null) => void
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useMatchStore = create<MatchStore>((set) => ({
  // Start with placeholders so UI never looks empty
  formats: PLACEHOLDER_FORMATS,
  entryTiers: PLACEHOLDER_TIERS,
  formatInfo: PLACEHOLDER_FORMAT_INFO,
  selectedFormat: null,
   selectedTierIndex: null, 
  isLoading: false,
  error: null,
  setFormats: (formats) => set({ formats }),
  setEntryTiers: (tiers) => set({ entryTiers: tiers }),
  setFormatInfo: (info) => set({ formatInfo: info }),
  setSelectedFormat: (selectedFormat) => set({ selectedFormat }),
  setSelectedTierIndex: (selectedTierIndex) => set({ selectedTierIndex }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}));
