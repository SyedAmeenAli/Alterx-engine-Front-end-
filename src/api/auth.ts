import { apiGet, apiPost } from "./http"

const verifierKey = "alterx_pkce_verifier"
const stateKey = "alterx_pkce_state"

export interface AuthSession {
  userId: string
}

export async function startLogin() {
  const verifier = randomString(64)
  const state = randomString(32)
  const codeChallenge = await sha256Base64Url(verifier)
  const redirectUri = `${window.location.origin}/auth/callback`

  sessionStorage.setItem(verifierKey, verifier)
  sessionStorage.setItem(stateKey, state)

  const response = await fetch("/api/v1/auth/login", {
    method: "POST",
    credentials: "include",
    redirect: "manual",
    headers: {
      "Accept": "application/json, application/problem+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ redirectUri, state, codeChallenge }),
  })

  const location = response.headers.get("Location")
  if (location) {
    const url = new URL(location)
    if (url.hostname === "mock.identity.local") {
      await completeLogin({ code: "user:00000000-0000-7000-8000-000000000101", state })
      return
    }
    window.location.assign(location)
    await new Promise(() => undefined)
  }

  if (!response.ok) {
    const message = await response.text()
    throw new Error(message || "Unable to start sign-in")
  }
}

export async function completeLogin(query: { code?: string | null; state?: string | null }) {
  const verifier = sessionStorage.getItem(verifierKey)
  const expectedState = sessionStorage.getItem(stateKey)
  if (!query.code || !query.state || !verifier || query.state !== expectedState) {
    throw new Error("Invalid sign-in callback")
  }

  const redirectUri = `${window.location.origin}/auth/callback`
  await apiGet<AuthSession>(
    `/api/v1/auth/callback?code=${encodeURIComponent(query.code)}&redirect_uri=${encodeURIComponent(redirectUri)}&code_verifier=${encodeURIComponent(verifier)}`,
  )

  sessionStorage.removeItem(verifierKey)
  sessionStorage.removeItem(stateKey)
}

export async function refreshSession() {
  return apiPost<AuthSession>("/api/v1/auth/refresh")
}

export async function logout() {
  await apiPost<void>("/api/v1/auth/logout")
}

function randomString(length: number) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return base64Url(bytes)
}

async function sha256Base64Url(value: string) {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return base64Url(new Uint8Array(digest))
}

function base64Url(bytes: Uint8Array) {
  let binary = ""
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
