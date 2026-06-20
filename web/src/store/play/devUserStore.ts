import { create } from "zustand";

interface DevUserState {
  userId: string;
}

const generateId = () => {
  if (typeof window === "undefined") {
    return "server";
  }

  const existing = localStorage.getItem("kaown-dev-user");

  if (existing) return existing;

  const id = crypto.randomUUID();
  localStorage.setItem("kaown-dev-user", id);

  return id;
};


export const useDevUserStore = create<DevUserState>(() => ({
  userId:
    typeof window !== "undefined"
      ? generateId()
      : "server",
}));