import type {
  Agent, AgentTool, AgentVersion, AgentProposal, AgentTestResponse, AgentReadinessCheck,
  AgentModelConfig, AgentTraceEvent, HumanAction,
} from "../types"
import { mockHumanActions } from "../mock/data"

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// --- Mock model providers (frontend display only, no real API calls) ---
export interface MockModelProvider {
  id: string
  name: string
  status: "healthy" | "degraded"
  models: { id: string; name: string }[]
}

export const mockModelProviders: MockModelProvider[] = [
  { id: "openai", name: "OpenAI", status: "healthy", models: [{ id: "gpt-5", name: "GPT-5" }, { id: "gpt-5-mini", name: "GPT-5 Mini" }] },
  { id: "anthropic", name: "Anthropic", status: "healthy", models: [{ id: "claude-4.5-sonnet", name: "Claude 4.5 Sonnet" }, { id: "claude-4.5-haiku", name: "Claude 4.5 Haiku" }] },
  { id: "googleai", name: "Google AI", status: "degraded", models: [{ id: "gemini-2.5-pro", name: "Gemini 2.5 Pro" }] },
]

// --- Mock agent tools (reusable capability catalogue) ---
export const mockAgentTools: AgentTool[] = [
  { id: "tool_wf_support", name: "Run Customer Support Triage Workflow", type: "workflow", description: "Invokes the Customer Support Triage workflow to route and resolve tickets.", workflowId: "wf_01JXYZ123", enabled: true },
  { id: "tool_wf_invoice", name: "Run Invoice Processing Workflow", type: "workflow", description: "Invokes the Invoice Processing workflow to extract and sync invoice data.", workflowId: "wf_01JXYZ125", enabled: true },
  { id: "tool_wf_lead", name: "Run Lead Qualification Pipeline", type: "workflow", description: "Invokes the Lead Qualification Pipeline to score inbound leads.", workflowId: "wf_01JXYZ124", enabled: true },
  { id: "tool_slack", name: "Send Slack Message", type: "connection_action", description: "Sends a message to a Slack channel via the Acme Engineering Slack connection.", connectionId: "conn_01", enabled: true },
  { id: "tool_gmail", name: "Send Email via Gmail", type: "connection_action", description: "Sends an email through the Support Shared Inbox connection.", connectionId: "conn_03", enabled: true },
  { id: "tool_knowledge_search", name: "Search Support Knowledge", type: "knowledge", description: "Retrieves relevant chunks from bound knowledge sources.", enabled: true },
  { id: "tool_human_approval", name: "Request Human Approval", type: "human_action", description: "Creates a Human Action and pauses execution until resolved.", enabled: true },
  { id: "tool_crm_record", name: "Create CRM Record", type: "http", description: "Mock HTTP action that creates a record in the connected CRM.", enabled: true },
]

const now = () => new Date().toISOString()
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString()
const minsAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()

const creator = { id: "u_1", name: "Sarah Connor" }

// --- Mock agents ---
export const mockAgents: Agent[] = [
  {
    id: "ag_1",
    name: "Customer Support Agent",
    description: "Handles inbound customer support questions and escalates refunds.",
    type: "general",
    status: "active",
    currentVersion: 4,
    instructions: "You are a customer support operations agent.\n\nYour responsibilities:\n- Understand the customer request.\n- Search the support knowledge base.\n- Resolve routine questions directly.\n- Escalate refund requests above policy limits.\n- Never invent policy information.",
    modelConfig: { provider: "openai", model: "gpt-5", temperature: 0.3, maxOutputTokens: 2048, responseFormat: "text" },
    toolIds: ["tool_wf_support", "tool_slack", "tool_knowledge_search", "tool_human_approval"],
    workflowIds: ["wf_01JXYZ123"],
    knowledgeSourceIds: ["ks_01", "ks_02"],
    connectionIds: ["conn_01"],
    memoryConfig: { enabled: true, scope: "conversation", retentionDays: 30 },
    policyConfig: { requireVerification: true, maxToolCalls: 6, maxRunDurationSeconds: 120, allowExternalActions: true, requireHumanApprovalFor: ["Sending refunds"] },
    escalationConfig: { enabled: true, triggers: ["policy_boundary", "user_request"], destination: "human_action", notes: "Escalate refunds above $200." },
    createdBy: creator,
    createdAt: daysAgo(60),
    updatedAt: minsAgo(8),
  },
  {
    id: "ag_2",
    name: "Research Analyst",
    description: "Gathers competitor context and prepares briefs.",
    type: "general",
    status: "draft",
    currentVersion: 1,
    instructions: "You are a research analyst agent.\n\n- Gather context on the requested company or topic.\n- Summarize recent news and positioning.\n- Cite sources for every claim.",
    modelConfig: { provider: "anthropic", model: "claude-4.5-sonnet", temperature: 0.4, maxOutputTokens: 4096, responseFormat: "text" },
    toolIds: ["tool_knowledge_search"],
    workflowIds: ["wf_01JXYZ126"],
    knowledgeSourceIds: ["ks_03"],
    connectionIds: [],
    memoryConfig: { enabled: false, scope: "conversation" },
    policyConfig: { requireVerification: false, maxToolCalls: 4, allowExternalActions: false },
    escalationConfig: { enabled: false, triggers: [], destination: "abort" },
    createdBy: creator,
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
  },
  {
    id: "ag_3",
    name: "Sales Qualification Agent",
    description: "Scores inbound leads and notifies the sales channel.",
    type: "general",
    status: "active",
    currentVersion: 2,
    instructions: "You are a sales qualification agent.\n\n- Review lead form submissions.\n- Score fit against ideal customer profile.\n- Notify #sales-leads in Slack for qualified leads.",
    modelConfig: { provider: "openai", model: "gpt-5-mini", temperature: 0.2, maxOutputTokens: 1024, responseFormat: "structured" },
    toolIds: ["tool_wf_lead", "tool_slack", "tool_crm_record"],
    workflowIds: ["wf_01JXYZ124"],
    knowledgeSourceIds: ["ks_01"],
    connectionIds: ["conn_01"],
    memoryConfig: { enabled: true, scope: "agent", retentionDays: 90 },
    policyConfig: { requireVerification: false, maxToolCalls: 5, allowExternalActions: true },
    escalationConfig: { enabled: true, triggers: ["tool_failure"], destination: "human_action" },
    createdBy: creator,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(2),
  },
  {
    id: "ag_4",
    name: "Incident Response Agent",
    description: "Monitors production incidents and coordinates first response.",
    type: "general",
    status: "paused",
    currentVersion: 3,
    instructions: "You are an incident response agent.\n\n- Classify incident severity.\n- Post updates to the engineering Slack channel.\n- Escalate critical incidents to a human immediately.",
    modelConfig: { provider: "anthropic", model: "claude-4.5-sonnet", temperature: 0.1, maxOutputTokens: 2048, responseFormat: "text" },
    toolIds: ["tool_slack", "tool_gmail", "tool_human_approval"],
    workflowIds: ["wf_01JXYZ127"],
    knowledgeSourceIds: [],
    connectionIds: ["conn_01", "conn_03"],
    memoryConfig: { enabled: true, scope: "workspace", retentionDays: 14 },
    policyConfig: { requireVerification: true, maxToolCalls: 8, allowExternalActions: true, requireHumanApprovalFor: ["Running production changes"] },
    escalationConfig: { enabled: true, triggers: ["high_risk_action", "tool_failure"], destination: "human_action" },
    createdBy: creator,
    createdAt: daysAgo(90),
    updatedAt: daysAgo(3),
  },
  {
    id: "ag_5",
    name: "Invoice Review Agent",
    description: "Reviews invoices for anomalies and flags risk before approval.",
    type: "general",
    status: "draft",
    currentVersion: 1,
    instructions: "You are an invoice review agent.\n\n- Extract line items from the invoice.\n- Compare against the support policy for spend limits.\n- Flag anomalies for human approval.",
    modelConfig: { provider: "openai", model: "gpt-5", temperature: 0.2, maxOutputTokens: 2048, responseFormat: "structured" },
    toolIds: ["tool_wf_invoice", "tool_human_approval"],
    workflowIds: ["wf_01JXYZ125"],
    knowledgeSourceIds: ["ks_02"],
    connectionIds: [],
    memoryConfig: { enabled: false, scope: "conversation" },
    policyConfig: { requireVerification: true, maxToolCalls: 5, allowExternalActions: false, requireHumanApprovalFor: ["Publishing content"] },
    escalationConfig: { enabled: true, triggers: ["policy_boundary"], destination: "human_action" },
    createdBy: creator,
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  // Voice agents
  {
    id: "ag_6",
    name: "Inbound Support Agent",
    description: "Answers inbound support calls on the primary support line.",
    type: "voice",
    status: "active",
    currentVersion: 3,
    instructions: "You are a friendly voice support agent for Acme. Keep answers short and confirm understanding before acting.",
    modelConfig: { provider: "openai", model: "gpt-5", temperature: 0.4, maxOutputTokens: 512, responseFormat: "text" },
    toolIds: ["tool_knowledge_search", "tool_human_approval"],
    workflowIds: [],
    knowledgeSourceIds: ["ks_01", "ks_02"],
    connectionIds: [],
    memoryConfig: { enabled: true, scope: "conversation", retentionDays: 7 },
    policyConfig: { requireVerification: false, maxToolCalls: 4, allowExternalActions: false },
    escalationConfig: { enabled: true, triggers: ["user_request", "low_confidence"], destination: "voice_transfer" },
    voiceConfig: {
      provider: "twilio", voice: "Aria", language: "English", greeting: "Hi, thanks for calling Acme Support. I'm the AlterX support assistant. How can I help?",
      inboundEnabled: true, outboundEnabled: false, interruptionEnabled: true, endOfTurnSensitivity: "medium",
      silenceTimeoutSeconds: 10, maxCallDurationMinutes: 15, channelId: "vc_01",
      transferConfig: { enabled: true, triggers: ["user_request", "low_confidence"], destinationType: "human_action", destinationLabel: "Support Human Action Centre" },
    },
    createdBy: creator,
    createdAt: daysAgo(40),
    updatedAt: minsAgo(30),
  },
  {
    id: "ag_7",
    name: "Sales Qualification Caller",
    description: "Outbound caller that qualifies leads before handoff to sales.",
    type: "voice",
    status: "draft",
    currentVersion: 1,
    instructions: "You are an outbound sales qualification caller. Confirm interest, gather budget/timeline, and end politely if declined.",
    modelConfig: { provider: "openai", model: "gpt-5-mini", temperature: 0.5, maxOutputTokens: 512, responseFormat: "text" },
    toolIds: ["tool_crm_record"],
    workflowIds: [],
    knowledgeSourceIds: [],
    connectionIds: [],
    memoryConfig: { enabled: false, scope: "conversation" },
    policyConfig: { requireVerification: false, maxToolCalls: 3, allowExternalActions: true },
    escalationConfig: { enabled: false, triggers: [], destination: "abort" },
    voiceConfig: {
      voice: "Nova", language: "English", greeting: "Hi, this is the AlterX assistant calling about your recent inquiry.",
      inboundEnabled: false, outboundEnabled: true, interruptionEnabled: true, endOfTurnSensitivity: "medium",
      silenceTimeoutSeconds: 10, maxCallDurationMinutes: 8,
      // no channelId assigned yet -> activation blocked
    },
    createdBy: creator,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
  {
    id: "ag_8",
    name: "Appointment Scheduling Agent",
    description: "Books and confirms appointments over the phone.",
    type: "voice",
    status: "active",
    currentVersion: 2,
    instructions: "You schedule appointments. Confirm date, time, and contact details, then read them back before ending the call.",
    modelConfig: { provider: "anthropic", model: "claude-4.5-haiku", temperature: 0.3, maxOutputTokens: 512, responseFormat: "text" },
    toolIds: ["tool_crm_record"],
    workflowIds: [],
    knowledgeSourceIds: [],
    connectionIds: [],
    memoryConfig: { enabled: true, scope: "conversation", retentionDays: 7 },
    policyConfig: { requireVerification: false, maxToolCalls: 3, allowExternalActions: true },
    escalationConfig: { enabled: true, triggers: ["user_request"], destination: "voice_transfer" },
    voiceConfig: {
      provider: "twilio", voice: "Sage", language: "English", greeting: "Hello, I can help you book an appointment. What day works for you?",
      inboundEnabled: true, outboundEnabled: true, interruptionEnabled: false, endOfTurnSensitivity: "low",
      silenceTimeoutSeconds: 20, maxCallDurationMinutes: 10, channelId: "vc_01",
      transferConfig: { enabled: true, triggers: ["user_request"], destinationType: "human_action", destinationLabel: "Front Desk" },
    },
    createdBy: creator,
    createdAt: daysAgo(15),
    updatedAt: daysAgo(1),
  },
  {
    id: "ag_9",
    name: "AI Receptionist",
    description: "General-purpose receptionist for incoming company calls.",
    type: "voice",
    status: "paused",
    currentVersion: 1,
    instructions: "You are the AlterX receptionist. Greet callers, identify their need, and route them appropriately.",
    modelConfig: { provider: "openai", model: "gpt-5-mini", temperature: 0.4, maxOutputTokens: 512, responseFormat: "text" },
    toolIds: ["tool_knowledge_search"],
    workflowIds: [],
    knowledgeSourceIds: ["ks_03"],
    connectionIds: [],
    memoryConfig: { enabled: false, scope: "conversation" },
    policyConfig: { requireVerification: false, maxToolCalls: 2, allowExternalActions: false },
    escalationConfig: { enabled: true, triggers: ["user_request"], destination: "voice_transfer" },
    voiceConfig: {
      provider: "twilio", voice: "Ember", language: "Hindi", greeting: "Namaste, AlterX mein aapka swagat hai. Main aapki kaise madad kar sakta hoon?",
      inboundEnabled: true, outboundEnabled: false, interruptionEnabled: true, endOfTurnSensitivity: "medium",
      silenceTimeoutSeconds: 5, maxCallDurationMinutes: 6, channelId: "vc_01",
      transferConfig: { enabled: false, triggers: [], destinationType: "human_action" },
    },
    createdBy: creator,
    createdAt: daysAgo(50),
    updatedAt: daysAgo(10),
  },
]

// --- Mock versions ---
const mockAgentVersions: Record<string, AgentVersion[]> = {}
mockAgents.forEach(a => {
  const versions: AgentVersion[] = []
  for (let v = 1; v <= a.currentVersion; v++) {
    versions.push({
      id: `${a.id}_v${v}`,
      agentId: a.id,
      version: v,
      status: v === a.currentVersion ? "published" : "superseded",
      summary: v === 1 ? "Initial draft" : v === a.currentVersion ? "Latest published version" : `Revision ${v}`,
      createdAt: daysAgo(a.currentVersion - v + 1),
      createdBy: creator,
      snapshot: {
        instructions: a.instructions,
        modelConfig: a.modelConfig,
        toolIds: a.toolIds,
        workflowIds: a.workflowIds,
        knowledgeSourceIds: a.knowledgeSourceIds,
        connectionIds: a.connectionIds,
        memoryConfig: a.memoryConfig,
        policyConfig: a.policyConfig,
        escalationConfig: a.escalationConfig,
        voiceConfig: a.voiceConfig,
      },
    })
  }
  mockAgentVersions[a.id] = versions.reverse()
})

function findAgent(id: string): Agent {
  const agent = mockAgents.find(a => a.id === id)
  if (!agent) throw new Error("AGENT_NOT_FOUND")
  return agent
}

function readinessChecks(agent: Agent): AgentReadinessCheck[] {
  const checks: AgentReadinessCheck[] = []
  checks.push({
    id: "instructions", label: "Instructions",
    status: agent.instructions.trim().length > 20 ? "ready" : "required",
    detail: agent.instructions.trim().length > 20 ? undefined : "Add instructions describing the agent's responsibilities.",
  })
  const provider = mockModelProviders.find(p => p.id === agent.modelConfig.provider)
  checks.push({
    id: "model", label: "Model",
    status: !provider ? "required" : provider.status === "degraded" ? "warning" : "ready",
    detail: !provider ? "Choose a model provider." : provider.status === "degraded" ? `${provider.name} is currently degraded.` : undefined,
  })
  const degradedTools = agent.toolIds
    .map(id => mockAgentTools.find(t => t.id === id))
    .filter(t => t?.type === "connection_action" && t.connectionId === "conn_03")
  checks.push({
    id: "tools", label: "Required tools",
    status: degradedTools.length > 0 ? "warning" : "ready",
    detail: degradedTools.length > 0 ? "Gmail connection has expired credentials." : undefined,
  })
  checks.push({
    id: "connections", label: "Connections",
    status: "ready",
  })
  checks.push({
    id: "knowledge", label: "Knowledge",
    status: "ready",
  })
  checks.push({
    id: "policies", label: "Policies",
    status: "ready",
  })
  if (agent.type === "voice") {
    checks.push({
      id: "voice_channel", label: "Voice channel",
      status: agent.voiceConfig?.channelId ? "ready" : "required",
      detail: agent.voiceConfig?.channelId ? undefined : "Configure a voice channel before activating this agent.",
    })
  }
  return checks
}

export const agentsService = {
  list: async (filters?: { type?: string; status?: string; q?: string }): Promise<Agent[]> => {
    await delay(400)
    let items = mockAgents.filter(a => a.status !== "archived" || filters?.status === "archived")
    if (filters?.type && filters.type !== "all") items = items.filter(a => a.type === filters.type)
    if (filters?.status && filters.status !== "all") items = items.filter(a => a.status === filters.status)
    if (filters?.q) {
      const q = filters.q.toLowerCase()
      items = items.filter(a =>
        a.name.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q) ||
        a.modelConfig.model.toLowerCase().includes(q) ||
        a.workflowIds.some(w => w.toLowerCase().includes(q))
      )
    }
    return items
  },

  get: async (id: string): Promise<Agent> => {
    await delay(300)
    return findAgent(id)
  },

  create: async (data: Partial<Agent>): Promise<Agent> => {
    await delay(700)
    const newAgent: Agent = {
      id: "ag_" + Date.now(),
      name: data.name || "Untitled Agent",
      description: data.description,
      type: data.type || "general",
      status: "draft",
      currentVersion: 1,
      instructions: data.instructions || "",
      modelConfig: data.modelConfig || { provider: "openai", model: "gpt-5", temperature: 0.3, responseFormat: "text" },
      toolIds: data.toolIds || [],
      workflowIds: data.workflowIds || [],
      knowledgeSourceIds: data.knowledgeSourceIds || [],
      connectionIds: data.connectionIds || [],
      memoryConfig: data.memoryConfig || { enabled: false, scope: "conversation" },
      policyConfig: data.policyConfig || { requireVerification: false, allowExternalActions: false },
      escalationConfig: data.escalationConfig || { enabled: false, triggers: [], destination: "human_action" },
      voiceConfig: data.voiceConfig,
      createdBy: creator,
      createdAt: now(),
      updatedAt: now(),
    }
    mockAgents.unshift(newAgent)
    mockAgentVersions[newAgent.id] = [{
      id: `${newAgent.id}_v1`, agentId: newAgent.id, version: 1, status: "draft", summary: "Initial draft",
      createdAt: now(), createdBy: creator,
      snapshot: {
        instructions: newAgent.instructions, modelConfig: newAgent.modelConfig, toolIds: newAgent.toolIds,
        workflowIds: newAgent.workflowIds, knowledgeSourceIds: newAgent.knowledgeSourceIds, connectionIds: newAgent.connectionIds,
        memoryConfig: newAgent.memoryConfig, policyConfig: newAgent.policyConfig, escalationConfig: newAgent.escalationConfig, voiceConfig: newAgent.voiceConfig,
      },
    }]
    return newAgent
  },

  update: async (id: string, data: Partial<Agent>): Promise<Agent> => {
    await delay(500)
    const agent = findAgent(id)
    Object.assign(agent, data, { updatedAt: now() })
    return agent
  },

  saveVersion: async (id: string, summary?: string): Promise<AgentVersion> => {
    await delay(600)
    const agent = findAgent(id)
    agent.currentVersion += 1
    agent.updatedAt = now()
    const versions = mockAgentVersions[id] || []
    versions.forEach(v => { if (v.status === "published") v.status = "superseded" })
    const newVersion: AgentVersion = {
      id: `${id}_v${agent.currentVersion}`, agentId: id, version: agent.currentVersion, status: "published",
      summary: summary || "Saved changes", createdAt: now(), createdBy: creator,
      snapshot: {
        instructions: agent.instructions, modelConfig: agent.modelConfig, toolIds: agent.toolIds,
        workflowIds: agent.workflowIds, knowledgeSourceIds: agent.knowledgeSourceIds, connectionIds: agent.connectionIds,
        memoryConfig: agent.memoryConfig, policyConfig: agent.policyConfig, escalationConfig: agent.escalationConfig, voiceConfig: agent.voiceConfig,
      },
    }
    versions.unshift(newVersion)
    mockAgentVersions[id] = versions
    return newVersion
  },

  duplicate: async (id: string): Promise<Agent> => {
    await delay(600)
    const source = findAgent(id)
    const copy: Agent = {
      ...structuredClone(source),
      id: "ag_" + Date.now(),
      name: `${source.name} Copy`,
      status: "draft",
      currentVersion: 1,
      createdAt: now(),
      updatedAt: now(),
    }
    mockAgents.unshift(copy)
    mockAgentVersions[copy.id] = [{
      id: `${copy.id}_v1`, agentId: copy.id, version: 1, status: "draft", summary: `Duplicated from ${source.name}`,
      createdAt: now(), createdBy: creator, snapshot: mockAgentVersions[id][0].snapshot,
    }]
    return copy
  },

  activate: async (id: string): Promise<Agent> => {
    await delay(500)
    const agent = findAgent(id)
    const checks = readinessChecks(agent)
    if (checks.some(c => c.status === "required")) {
      const err = new Error("AGENT_NOT_READY")
      ;(err as any).checks = checks
      throw err
    }
    agent.status = "active"
    agent.updatedAt = now()
    return agent
  },

  pause: async (id: string): Promise<Agent> => {
    await delay(400)
    const agent = findAgent(id)
    agent.status = "paused"
    agent.updatedAt = now()
    return agent
  },

  archive: async (id: string): Promise<Agent> => {
    await delay(400)
    const agent = findAgent(id)
    agent.status = "archived"
    agent.updatedAt = now()
    return agent
  },

  readiness: async (id: string): Promise<AgentReadinessCheck[]> => {
    await delay(300)
    return readinessChecks(findAgent(id))
  },

  tools: {
    list: async (): Promise<AgentTool[]> => {
      await delay(300)
      return mockAgentTools
    },
  },

  versions: {
    list: async (id: string): Promise<AgentVersion[]> => {
      await delay(400)
      return mockAgentVersions[id] || []
    },
    get: async (id: string, version: number): Promise<AgentVersion> => {
      await delay(300)
      const v = (mockAgentVersions[id] || []).find(v => v.version === version)
      if (!v) throw new Error("Not found")
      return v
    },
  },

  rollback: async (id: string, version: number): Promise<AgentVersion> => {
    await delay(700)
    const agent = findAgent(id)
    const target = (mockAgentVersions[id] || []).find(v => v.version === version)
    if (!target) throw new Error("Not found")
    Object.assign(agent, target.snapshot, { updatedAt: now() })
    agent.currentVersion += 1
    const versions = mockAgentVersions[id]
    versions.forEach(v => { if (v.status === "published") v.status = "superseded" })
    const newVersion: AgentVersion = {
      id: `${id}_v${agent.currentVersion}`, agentId: id, version: agent.currentVersion, status: "published",
      summary: `Rolled back to v${version}`, createdAt: now(), createdBy: creator, snapshot: target.snapshot,
    }
    versions.unshift(newVersion)
    return newVersion
  },

  // Deterministic mock test scenarios, chosen by keyword in the message.
  test: async (id: string, payload: { message: string }): Promise<AgentTestResponse> => {
    await delay(1000)
    const agent = findAgent(id)
    const msg = payload.message.toLowerCase()
    const trace: AgentTraceEvent[] = [
      { id: "t1", type: "user_message", label: "User message received", timestamp: now() },
      { id: "t2", type: "model_started", label: `Model started (${agent.modelConfig.model})`, timestamp: now() },
    ]

    if (msg.includes("fail") || msg.includes("unavailable") || msg.includes("error")) {
      const toolCall = { id: "tc_1", toolId: "tool_gmail", toolName: "Send Email via Gmail", status: "failed" as const, durationMs: 240 }
      trace.push(
        { id: "t3", type: "tool_selected", label: "Selected tool: Send Email via Gmail", timestamp: now() },
        { id: "t4", type: "tool_completed", label: "Tool failed", detail: "Connection expired", timestamp: now(), toolCall },
      )
      return {
        message: "I couldn't complete this because the Gmail connection has expired credentials.",
        sources: [], toolCalls: [toolCall], cost: 0.01, trace, status: "failed", errorCode: "TOOL_UNAVAILABLE",
      }
    }

    if (msg.includes("refund") || msg.includes("approv")) {
      const action: HumanAction = {
        id: "ha_" + Date.now(),
        type: "approval",
        status: "open",
        priority: "high",
        title: `Approve refund request from ${agent.name} test session`,
        description: payload.message,
        workspaceId: "ws_default",
        runId: "run_test_" + Date.now(),
        createdAt: now(),
      }
      mockHumanActions.unshift(action)
      trace.push(
        { id: "t3", type: "tool_selected", label: "Selected tool: Request Human Approval", timestamp: now() },
        { id: "t4", type: "human_action_created", label: "Human Action created", detail: action.title, timestamp: now() },
      )
      return {
        message: "This refund exceeds the policy limit, so I've created a Human Action for approval before proceeding.",
        sources: [], toolCalls: [{ id: "tc_2", toolId: "tool_human_approval", toolName: "Request Human Approval", status: "completed", durationMs: 90 }],
        cost: 0.02, trace, status: "waiting", humanActionId: action.id,
      }
    }

    // default: knowledge retrieval + tool call success
    const toolCall = { id: "tc_3", toolId: "tool_wf_support", toolName: "Run Customer Support Triage Workflow", status: "completed" as const, durationMs: 420 }
    trace.push(
      { id: "t3", type: "knowledge_retrieval", label: "Knowledge retrieved from Product Documentation", timestamp: now() },
      { id: "t4", type: "tool_selected", label: "Selected tool: Run Customer Support Triage Workflow", timestamp: now() },
      { id: "t5", type: "tool_completed", label: "Tool completed", timestamp: now(), toolCall },
      { id: "t6", type: "verification", label: "Response verified against knowledge sources", timestamp: now() },
      { id: "t7", type: "agent_response", label: "Agent responded", timestamp: now() },
    )
    return {
      message: "I found the answer in our Product Documentation: you can reset your password from Settings > Security. I've also logged this interaction in the support workflow.",
      sources: [{ id: "prov_1", sourceId: "ks_01", sourceName: "Product Documentation", documentName: "Account Settings Guide", confidence: 0.92, excerpt: "To reset your password, go to Settings > Security > Reset Password." }],
      toolCalls: [toolCall], verification: "passed", cost: 0.04, trace, status: "completed",
    }
  },
}

export const agentBuilderService = {
  compile: async ({ goal }: { goal: string; answers?: Record<string, string> }): Promise<AgentProposal> => {
    await delay(1200)
    const g = goal.toLowerCase()
    const model: AgentModelConfig = { provider: "openai", model: "gpt-5", temperature: 0.3, maxOutputTokens: 2048, responseFormat: "text" }

    if (g.includes("support") || g.includes("customer")) {
      return {
        name: "Customer Support Agent",
        instructions: "You are a customer support operations agent.\n\n- Understand the customer request.\n- Search the support knowledge base.\n- Resolve routine questions directly.\n- Escalate refund requests above policy limits.",
        model, suggestedToolIds: ["tool_wf_support", "tool_knowledge_search", "tool_human_approval"],
        suggestedWorkflowIds: ["wf_01JXYZ123"], suggestedKnowledgeSourceIds: ["ks_01", "ks_02"],
        suggestedEscalation: { enabled: true, triggers: ["policy_boundary", "user_request"], destination: "human_action" },
        warnings: [],
      }
    }
    if (g.includes("sales") || g.includes("lead") || g.includes("prospect")) {
      return {
        name: "Sales Qualification Agent",
        instructions: "You are a sales qualification agent.\n\n- Review lead submissions.\n- Score fit against the ideal customer profile.\n- Notify sales for qualified leads.",
        model, suggestedToolIds: ["tool_wf_lead", "tool_slack"],
        suggestedWorkflowIds: ["wf_01JXYZ124"], suggestedKnowledgeSourceIds: [],
        suggestedEscalation: { enabled: true, triggers: ["tool_failure"], destination: "human_action" },
        warnings: [],
      }
    }
    if (g.includes("invoice") || g.includes("finance") || g.includes("risk")) {
      return {
        name: "Invoice Review Agent",
        instructions: "You are an invoice review agent.\n\n- Extract line items from invoices.\n- Flag anomalies against policy.\n- Request human approval for exceptions.",
        model, suggestedToolIds: ["tool_wf_invoice", "tool_human_approval"],
        suggestedWorkflowIds: ["wf_01JXYZ125"], suggestedKnowledgeSourceIds: ["ks_02"],
        suggestedEscalation: { enabled: true, triggers: ["policy_boundary"], destination: "human_action" },
        warnings: ["No connection selected yet — configure one before activating."],
      }
    }
    if (g.includes("incident") || g.includes("production") || g.includes("monitor")) {
      return {
        name: "Incident Response Agent",
        instructions: "You are an incident response agent.\n\n- Classify incident severity.\n- Post updates to the engineering channel.\n- Escalate critical incidents immediately.",
        model, suggestedToolIds: ["tool_slack", "tool_human_approval"],
        suggestedWorkflowIds: ["wf_01JXYZ127"], suggestedKnowledgeSourceIds: [],
        suggestedEscalation: { enabled: true, triggers: ["high_risk_action", "tool_failure"], destination: "human_action" },
        warnings: [],
      }
    }
    // generic research/default proposal
    return {
      name: "Research Assistant",
      instructions: `You are an assistant configured to help with: ${goal}.\n\n- Understand the request.\n- Search available knowledge sources.\n- Respond clearly and cite sources.`,
      model, suggestedToolIds: ["tool_knowledge_search"],
      suggestedWorkflowIds: [], suggestedKnowledgeSourceIds: ["ks_03"],
      suggestedEscalation: { enabled: false, triggers: [], destination: "abort" },
      warnings: ["No workflow matched this goal — you can add one later in the builder."],
    }
  },
}

export const mockModelProvidersService = {
  list: async (): Promise<MockModelProvider[]> => {
    await delay(200)
    return mockModelProviders
  },
}
