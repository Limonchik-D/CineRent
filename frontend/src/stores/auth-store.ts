"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UserProfileDto } from "@/lib/types/api";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfileDto | null;
  hasHydrated: boolean;
  setSession: (
    accessToken: string,
    refreshToken: string | null,
    user: UserProfileDto
  ) => void;
  setUser: (user: UserProfileDto) => void;
  logout: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      hasHydrated: false,
      setSession: (accessToken, refreshToken, user) =>
        set({ accessToken, refreshToken, user }),
      setUser: (user) => set({ user }),
      logout: () => set({ accessToken: null, refreshToken: null, user: null }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: "cinerent-auth",
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
