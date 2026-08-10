import { create } from "zustand"

interface AuthState {
  isAuthenticated: boolean
  signIn: () => void
  signOut: () => void
}

// Temporary mock auth store with local storage persistence
export const useAuth = create<AuthState>((set) => ({
  isAuthenticated: localStorage.getItem("alterx_auth") === "true",
  signIn: () => {
    localStorage.setItem("alterx_auth", "true")
    set({ isAuthenticated: true })
  },
  signOut: () => {
    localStorage.removeItem("alterx_auth")
    set({ isAuthenticated: false })
  },
}))
