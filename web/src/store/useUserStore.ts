import { create } from "zustand"

const liveActivityTicker = [
  { label: "Adaeze redeemed ₦5,000 cash" },
  { label: "Adewale just won 20,000 GetTokens!" },
  { label: "Weekend Trivia Showdown starts in 3hrs" },
  { label: "Chinedu answered 10/10 questions correctly" },
  { label: "Fatima withdrew ₦12,500 to her bank account" },
  { label: "Over 500 players joined today's challenges" },
  { label: "Ifeanyi climbed to #3 on the weekly leaderboard" },
  { label: "Sarah completed her first trivia battle" },
  { label: "Sports Knowledge Challenge is now live" },
  { label: "Emeka earned a 7-day winning streak badge" },
];

type UserStore = {
  id: string
  username: string
  fullName: string
  email: string
  avatar: string | null
  rank: string
  getkoin: number
  followers: number
  following: number
  isOnline: boolean
  isPremium: boolean
  unreadChats: number
  notifications: number
  isVerified: boolean
  onboardingCompleted: boolean
  setUser: (user: Partial<UserStore>) => void
  clearUser: () => void
}

export const useUserStore = create<UserStore>((set) => ({
  id: "",
  username: "Thomas Shelby",
  fullName: "",
  email: "",
  avatar: null,
  rank: "ROOKIE",
  getkoin: 6473,
  followers: 17300,
  following: 1000,
  isOnline: true,
  isPremium: false,
  unreadChats: 6,
  notifications: 10,
  isVerified: false,
  onboardingCompleted: false,
  setUser: (user) => set((state) => ({ ...state, ...user })),
  clearUser: () => set({
    id: "", username: "", fullName: "", email: "",
    avatar: null, rank: "ROOKIE", getkoin: 0,
    followers: 0, following: 0, isOnline: false,
    isPremium: false, unreadChats: 0, notifications: 0,
    isVerified: false, onboardingCompleted: false,
  }),
}))