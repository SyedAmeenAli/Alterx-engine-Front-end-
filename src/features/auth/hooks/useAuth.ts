import { create } from "zustand"
import { logout, refreshSession, startLogin } from "@/api/auth"
import { isLiveApi } from "@/api/http"

interface AuthState {
  isAuthenticated: boolean
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}

export const useAuth = create<AuthState>((set) => ({
  isAuthenticated: localStorage.getItem("alterx_auth") === "true",
  signIn: async () => {
    if (isLiveApi) {
      await startLogin()
    }
    localStorage.setItem("alterx_auth", "true")
    set({ isAuthenticated: true })
  },
  signOut: async () => {
    if (isLiveApi) {
      await logout().catch(() => undefined)
    }
    localStorage.removeItem("alterx_auth")
    set({ isAuthenticated: false })
  },
  refresh: async () => {
    if (!isLiveApi) return
    await refreshSession()
    localStorage.setItem("alterx_auth", "true")
    set({ isAuthenticated: true })
  },
}))
