import type { AgentSession } from "../types"

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const minsAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()
const secsAgo = (s: number) => new Date(Date.now() - s * 1000).toISOString()

const mockSessions: Record<string, AgentSession[]> = {
  ag_1: [
    { id: "sess_1", agentId: "ag_1", channel: "chat", status: "completed", userLabel: "Jordan P.", startedAt: minsAgo(40), endedAt: minsAgo(38), runId: "run_ag1_1", cost: 0.04, outcome: "Resolved password reset question" },
    { id: "sess_2", agentId: "ag_1", channel: "chat", status: "waiting", userLabel: "Alicia R.", startedAt: minsAgo(12), runId: "run_ag1_2", cost: 0.02, outcome: "Waiting for refund approval" },
    { id: "sess_3", agentId: "ag_1", channel: "whatsapp", status: "failed", userLabel: "+1 555 0110", startedAt: minsAgo(90), endedAt: minsAgo(89), runId: "run_ag1_3", cost: 0.01, outcome: "Gmail connection unavailable" },
  ],
  ag_3: [
    { id: "sess_4", agentId: "ag_3", channel: "api", status: "completed", userLabel: "Inbound webform", startedAt: minsAgo(200), endedAt: minsAgo(199), runId: "run_ag3_1", cost: 0.03, outcome: "Lead scored 82/100, notified sales" },
  ],
}

export const agentSessionsService = {
  list: async (agentId: string): Promise<AgentSession[]> => {
    await delay(400)
    return mockSessions[agentId] || []
  },
  get: async (id: string): Promise<AgentSession> => {
    await delay(300)
    for (const sessions of Object.values(mockSessions)) {
      const found = sessions.find(s => s.id === id)
      if (found) return found
    }
    throw new Error("Not found")
  },
  create: async (agentId: string, channel: AgentSession["channel"] = "chat"): Promise<AgentSession> => {
    await delay(400)
    const session: AgentSession = {
      id: "sess_" + Date.now(), agentId, channel, status: "active", startedAt: secsAgo(0),
    }
    if (!mockSessions[agentId]) mockSessions[agentId] = []
    mockSessions[agentId].unshift(session)
    return session
  },
  stop: async (id: string): Promise<AgentSession> => {
    await delay(300)
    for (const sessions of Object.values(mockSessions)) {
      const found = sessions.find(s => s.id === id)
      if (found) {
        found.status = "cancelled"
        found.endedAt = secsAgo(0)
        return found
      }
    }
    throw new Error("Not found")
  },
}
