import type { VoiceCallSession, AgentTraceEvent, TranscriptTurn, AgentToolCall } from "../types"
import { mockHumanActions } from "../mock/data"

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const now = () => new Date().toISOString()
const minsAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString()

function turn(id: string, speaker: TranscriptTurn["speaker"], text: string, offsetSec: number): TranscriptTurn {
  return { id, speaker, text, timestamp: new Date(Date.now() - (600 - offsetSec) * 1000).toISOString() }
}

const mockCalls: Record<string, VoiceCallSession[]> = {
  ag_6: [
    {
      id: "call_1", agentId: "ag_6", channelId: "vc_01", direction: "inbound", status: "completed",
      caller: "+1 (555) 019-2231", startedAt: hoursAgo(2), endedAt: hoursAgo(2), durationSeconds: 96,
      outcome: "Resolved: invoice lookup", cost: 0.15, runId: "run_call_1",
      transcript: [
        turn("tr1", "agent", "Hi, thanks for calling Acme Support. I'm the AlterX support assistant. How can I help?", 2),
        turn("tr2", "caller", "I need help with my invoice.", 5),
        turn("tr3", "agent", "Sure. What's the invoice number?", 8),
        turn("tr4", "caller", "It's INV-4471.", 12),
        turn("tr5", "agent", "I found it — it was paid on the 3rd. Anything else?", 20),
        turn("tr6", "caller", "No, that's all, thanks.", 24),
      ],
      toolCalls: [
        { id: "ctc_1", toolId: "tool_knowledge_search", toolName: "Search invoice", status: "completed", durationMs: 320 },
        { id: "ctc_2", toolId: "tool_knowledge_search", toolName: "Check refund policy", status: "completed", durationMs: 180 },
      ],
    },
    {
      id: "call_2", agentId: "ag_6", channelId: "vc_01", direction: "inbound", status: "transferred",
      caller: "+1 (555) 044-7710", startedAt: hoursAgo(6), endedAt: hoursAgo(6), durationSeconds: 58,
      outcome: "Transferred to human", cost: 0.09, runId: "run_call_2", transferredTo: "Support Human Action Centre",
      transcript: [
        turn("tr7", "agent", "Hi, thanks for calling Acme Support. How can I help?", 2),
        turn("tr8", "caller", "I need to speak with a person.", 6),
        turn("tr9", "agent", "Of course. I'll transfer you now.", 9),
        turn("tr10", "system", "Transfer initiated to Support Human Action Centre.", 11),
      ],
      toolCalls: [
        { id: "ctc_3", toolId: "tool_human_approval", toolName: "Create Human Action", status: "completed", durationMs: 140 },
      ],
    },
    {
      id: "call_3", agentId: "ag_6", channelId: "vc_01", direction: "inbound", status: "failed",
      caller: "+1 (555) 083-1102", startedAt: minsAgo(50), endedAt: minsAgo(49), durationSeconds: 22,
      outcome: "Tool unavailable", cost: 0.03,
      transcript: [
        turn("tr11", "agent", "Hi, thanks for calling Acme Support. How can I help?", 2),
        turn("tr12", "caller", "Can you email me my invoice?", 6),
        turn("tr13", "system", "Send Email via Gmail failed — connection expired.", 10),
        turn("tr14", "agent", "I'm sorry, I couldn't send that email right now. I'll have someone follow up.", 14),
      ],
      toolCalls: [
        { id: "ctc_4", toolId: "tool_gmail", toolName: "Send Email via Gmail", status: "failed", durationMs: 210 },
      ],
    },
  ],
  ag_8: [
    {
      id: "call_4", agentId: "ag_8", channelId: "vc_01", direction: "outbound", status: "completed",
      recipient: "+1 (555) 067-2290", startedAt: hoursAgo(1), endedAt: hoursAgo(1), durationSeconds: 74,
      outcome: "Appointment booked for Thu 2pm", cost: 0.11, runId: "run_call_4",
      transcript: [
        turn("tr15", "agent", "Hello, I can help you book an appointment. What day works for you?", 2),
        turn("tr16", "caller", "Thursday afternoon works.", 6),
        turn("tr17", "agent", "Great, I have 2pm open on Thursday. Should I book that?", 10),
        turn("tr18", "caller", "Yes please.", 14),
        turn("tr19", "agent", "Booked for Thursday at 2pm. See you then!", 18),
      ],
      toolCalls: [
        { id: "ctc_5", toolId: "tool_crm_record", toolName: "Create CRM Record", status: "completed", durationMs: 260 },
      ],
    },
  ],
}

function findCall(callId: string): VoiceCallSession {
  for (const calls of Object.values(mockCalls)) {
    const found = calls.find(c => c.id === callId)
    if (found) return found
  }
  throw new Error("Not found")
}

export interface VoiceTestResult {
  transcript: TranscriptTurn[]
  trace: AgentTraceEvent[]
  toolCalls: AgentToolCall[]
  cost: number
  status: "connected" | "transferred" | "completed" | "failed"
  humanActionId?: string
}

export const voiceAgentsService = {
  test: async (_agentId: string, payload: { message: string; turnIndex: number }): Promise<VoiceTestResult> => {
    await delay(900)
    const msg = payload.message.toLowerCase()
    const callerTurn = turn(`vt_caller_${payload.turnIndex}`, "caller", payload.message, payload.turnIndex)

    if (msg.includes("human") || msg.includes("person") || msg.includes("transfer")) {
      const action = {
        id: "ha_voice_" + Date.now(), type: "escalation" as const, status: "open" as const, priority: "normal" as const,
        title: "Voice test: caller requested human transfer", workspaceId: "ws_default", runId: "run_voice_test_" + Date.now(), createdAt: now(),
      }
      mockHumanActions.unshift(action)
      return {
        transcript: [callerTurn, turn(`vt_agent_${payload.turnIndex}`, "agent", "Of course. I'll transfer you now.", payload.turnIndex + 2), turn(`vt_sys_${payload.turnIndex}`, "system", "Transfer initiated.", payload.turnIndex + 3)],
        trace: [
          { id: "vtr1", type: "user_message", label: "Speech input received", timestamp: now() },
          { id: "vtr2", type: "verification", label: "Escalation trigger: user_request", timestamp: now() },
          { id: "vtr3", type: "transfer_initiated", label: "Transfer initiated", timestamp: now() },
        ],
        toolCalls: [], cost: 0.02, status: "transferred", humanActionId: action.id,
      }
    }

    if (msg.includes("fail") || msg.includes("error")) {
      return {
        transcript: [callerTurn, turn(`vt_agent_${payload.turnIndex}`, "agent", "I'm sorry, I couldn't complete that right now.", payload.turnIndex + 2)],
        trace: [
          { id: "vtr4", type: "user_message", label: "Speech input received", timestamp: now() },
          { id: "vtr5", type: "tool_selected", label: "Selected tool: Send Email via Gmail", timestamp: now() },
          { id: "vtr6", type: "tool_completed", label: "Tool failed", detail: "Connection expired", timestamp: now() },
        ],
        toolCalls: [{ id: "vtc_1", toolId: "tool_gmail", toolName: "Send Email via Gmail", status: "failed", durationMs: 200 }],
        cost: 0.02, status: "failed",
      }
    }

    return {
      transcript: [callerTurn, turn(`vt_agent_${payload.turnIndex}`, "agent", "Got it — let me check that for you. One moment.", payload.turnIndex + 2), turn(`vt_agent2_${payload.turnIndex}`, "agent", "I found the answer in our knowledge base. Is there anything else?", payload.turnIndex + 5)],
      trace: [
        { id: "vtr7", type: "user_message", label: "Speech input received", timestamp: now() },
        { id: "vtr8", type: "model_started", label: "Model started", timestamp: now() },
        { id: "vtr9", type: "knowledge_retrieval", label: "Knowledge retrieved", timestamp: now() },
        { id: "vtr10", type: "agent_response", label: "Voice output generated", timestamp: now() },
      ],
      toolCalls: [{ id: "vtc_2", toolId: "tool_knowledge_search", toolName: "Search Support Knowledge", status: "completed", durationMs: 260 }],
      cost: 0.03, status: "connected",
    }
  },

  calls: {
    list: async (agentId: string): Promise<VoiceCallSession[]> => {
      await delay(400)
      return mockCalls[agentId] || []
    },
    get: async (callId: string): Promise<VoiceCallSession> => {
      await delay(300)
      return findCall(callId)
    },
  },
}
