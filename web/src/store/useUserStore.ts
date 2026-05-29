import { create } from "zustand"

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
  username: "",
  fullName: "",
  email: "",
  avatar: null,
  rank: "ROOKIE",
  getkoin: 0,
  followers: 0,
  following: 0,
  isOnline: false,
  isPremium: false,
  unreadChats: 0,
  notifications: 0,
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