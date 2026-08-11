import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Bot, Phone, Save, Play, Pause, Copy, Archive, Share2, FlaskConical, GitCommit, ListTree,
  Loader2, CheckCircle2, AlertTriangle, XCircle, MessageSquare, PhoneCall,
} from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/common/status-badge"
import { LoadingState } from "@/components/feedback/loading-state"
import { ErrorState } from "@/components/feedback/error-state"
import { RequirePermission } from "@/features/permissions/components/require-permission"
import { formatCurrency } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import type { Agent, AgentReadinessCheck } from "@/api/types"

type TabKey = "overview" | "instructions" | "model" | "tools" | "knowledge" | "memory" | "policies" | "escalation" | "channels"

const GENERAL_TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "instructions", label: "Instructions" },
  { key: "model", label: "Model" },
  { key: "tools", label: "Tools" },
  { key: "knowledge", label: "Knowledge" },
  { key: "memory", label: "Memory" },
  { key: "policies", label: "Policies" },
  { key: "escalation", label: "Escalation" },
]

const INSTRUCTION_TEMPLATES: Record<string, string> = {
  "Customer support": "You are a customer support operations agent.\n\nYour responsibilities:\n- Understand the customer request.\n- Search the support knowledge base.\n- Resolve routine questions directly.\n- Escalate refund requests above policy limits.\n- Never invent policy information.",
  "Research": "You are a research analyst agent.\n\n- Gather context on the requested company or topic.\n- Summarize recent news and positioning.\n- Cite sources for every claim.",
  "Sales assistant": "You are a sales qualification agent.\n\n- Review lead submissions.\n- Score fit against the ideal customer profile.\n- Notify sales for qualified leads.",
  "Operations": "You are an operations agent.\n\n- Monitor the relevant workflow for failures.\n- Post status updates to the team channel.\n- Escalate critical issues to a human.",
  "Coding/review": "You are a code review agent.\n\n- Review the diff for correctness and style.\n- Flag risky changes.\n- Never approve changes that touch security-sensitive code without human review.",
}

function ReadinessRow({ check }: { check: AgentReadinessCheck }) {
  const icon = check.status === "ready" ? <CheckCircle2 className="h-4 w-4 text-success" /> : check.status === "warning" ? <AlertTriangle className="h-4 w-4 text-warning" /> : <XCircle className="h-4 w-4 text-danger" />
  return (
    <div className="flex items-center justify-between py-2 border-b border-border last:border-0">
      <div className="flex items-center gap-2 text-sm">{icon}<span>{check.label}</span></div>
      {check.detail && <span className="text-xs text-muted-foreground">{check.detail}</span>}
    </div>
  )
}

export function AgentDetail() {
  const { agentId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [tab, setTab] = React.useState<TabKey>("overview")
  const [draft, setDraft] = React.useState<Agent | null>(null)

  const { data: agent, isLoading, error } = useQuery({
    queryKey: queryKeys.agents.detail(agentId!),
    queryFn: () => api.agents.get(agentId!),
    enabled: !!agentId,
  })

  const { data: allTools } = useQuery({ queryKey: queryKeys.agentTools.list, queryFn: () => api.agents.tools.list() })
  const { data: workflows } = useQuery({ queryKey: queryKeys.workflows.all, queryFn: () => api.getWorkflows() })
  const { data: knowledgeSources } = useQuery({ queryKey: queryKeys.knowledge.sources.list, queryFn: () => api.getKnowledgeSources() })
  const { data: connections } = useQuery({ queryKey: queryKeys.connections.list, queryFn: () => api.getConnections() })
  const { data: modelProviders } = useQuery({ queryKey: ["modelProviders"], queryFn: () => api.modelProviders.list() })
  const { data: voiceChannels } = useQuery({ queryKey: queryKeys.channels.voice.list, queryFn: () => api.getVoiceChannels(), enabled: agent?.type === "voice" })

  React.useEffect(() => {
    if (agent && !draft) setDraft(structuredClone(agent))
  }, [agent, draft])

  const isDirty = agent && draft ? JSON.stringify(agent) !== JSON.stringify(draft) : false

  const saveMutation = useMutation({
    mutationFn: () => api.agents.update(agentId!, draft!).then(() => api.agents.saveVersion(agentId!, "Manual save")),
    onSuccess: () => {
      toast.success("Agent saved")
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.detail(agentId!) })
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.versions(agentId!) })
    },
  })

  const lifecycleMutation = useMutation({
    mutationFn: (action: "activate" | "pause" | "duplicate" | "archive") => {
      if (action === "activate") return api.agents.activate(agentId!)
      if (action === "pause") return api.agents.pause(agentId!)
      if (action === "archive") return api.agents.archive(agentId!)
      return api.agents.duplicate(agentId!)
    },
    onSuccess: (result, action) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.detail(agentId!) })
      if (action === "duplicate") navigate(`/app/agents/${(result as Agent).id}`)
      else toast.success(`Agent ${action === "activate" ? "activated" : action === "pause" ? "paused" : "archived"}`)
    },
    onError: (err: any) => {
      if (err?.message === "AGENT_NOT_READY") toast.error("Agent isn't ready to activate. See the readiness checklist on Overview.")
      else toast.error("Action failed.")
    },
  })

  const chatMutation = useMutation({
    mutationFn: () => api.createConversation({ type: "general", title: `Chat with ${agent!.name}`, linkedAgentId: agentId }),
    onSuccess: (conv) => navigate(`/app/conversations/${conv.id}`),
  })

  if (isLoading || !draft) return <div className="p-6"><LoadingState fullScreen /></div>
  if (error || !agent) return <div className="p-6"><ErrorState description="Failed to load agent." /></div>

  const tabs = agent.type === "voice" ? [...GENERAL_TABS, { key: "channels" as TabKey, label: "Channels" }] : GENERAL_TABS
  const degradedProvider = modelProviders?.find(p => p.id === draft.modelConfig.provider && p.status === "degraded")

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col -m-6">
      {/* Header */}
      <div className="border-b border-border bg-surface px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {agent.type === "voice" ? <Phone className="h-5 w-5 text-primary shrink-0" /> : <Bot className="h-5 w-5 text-primary shrink-0" />}
          <div className="min-w-0">
            <h1 className="text-lg font-semibold truncate">{draft.name}</h1>
            <p className="text-xs text-muted-foreground">v{agent.currentVersion} · updated {new Date(agent.updatedAt).toLocaleString()}</p>
          </div>
          <StatusBadge status={agent.status} />
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <RequirePermission permission="agent.run">
            <Button variant="outline" size="sm" onClick={() => navigate(`/app/agents/${agentId}/test`)}>
              <FlaskConical className="mr-2 h-4 w-4" /> Test
            </Button>
          </RequirePermission>
          {agent.type === "general" && (
            <Button variant="outline" size="sm" onClick={() => chatMutation.mutate()} disabled={chatMutation.isPending}>
              <MessageSquare className="mr-2 h-4 w-4" /> Chat with agent
            </Button>
          )}
          {agent.type === "voice" && (
            <Button variant="outline" size="sm" onClick={() => navigate(`/app/agents/${agentId}/sessions`)}>
              <PhoneCall className="mr-2 h-4 w-4" /> Calls
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate(`/app/agents/${agentId}/versions`)}>
            <GitCommit className="mr-2 h-4 w-4" /> Versions
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/app/agents/${agentId}/sessions`)}>
            <ListTree className="mr-2 h-4 w-4" /> Sessions
          </Button>
          <RequirePermission permission="agent.create">
            <Button variant="outline" size="sm" onClick={() => lifecycleMutation.mutate("duplicate")}>
              <Copy className="mr-2 h-4 w-4" /> Duplicate
            </Button>
          </RequirePermission>
          <RequirePermission permission="agent.activate">
            {agent.status === "active" ? (
              <Button variant="outline" size="sm" onClick={() => lifecycleMutation.mutate("pause")}>
                <Pause className="mr-2 h-4 w-4" /> Pause
              </Button>
            ) : agent.status !== "archived" ? (
              <Button variant="outline" size="sm" onClick={() => lifecycleMutation.mutate("activate")} disabled={lifecycleMutation.isPending}>
                <Play className="mr-2 h-4 w-4" /> Activate
              </Button>
            ) : null}
          </RequirePermission>
          <RequirePermission permission="agent.delete">
            {agent.status !== "archived" && (
              <Button variant="outline" size="sm" onClick={() => lifecycleMutation.mutate("archive")}>
                <Archive className="mr-2 h-4 w-4" /> Archive
              </Button>
            )}
          </RequirePermission>
          <RequirePermission permission="agent.publish">
            <Button variant="outline" size="sm" onClick={() => navigate(`/app/seller/listings/new?agentId=${agentId}`)}>
              <Share2 className="mr-2 h-4 w-4" /> Publish
            </Button>
          </RequirePermission>
          <RequirePermission permission="agent.update">
            <Button size="sm" onClick={() => saveMutation.mutate()} disabled={!isDirty || saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save
            </Button>
          </RequirePermission>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Tab nav */}
        <nav className="w-48 shrink-0 border-r border-border bg-surface p-3 space-y-1 overflow-y-auto">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "w-full text-left rounded-md px-3 py-2 text-sm transition-colors",
                tab === t.key ? "bg-primary/10 text-primary font-medium" : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-2xl space-y-6">
            {tab === "overview" && (
              <OverviewTab agent={agent} draft={draft} setDraft={setDraft} />
            )}
            {tab === "instructions" && (
              <InstructionsTab draft={draft} setDraft={setDraft} />
            )}
            {tab === "model" && (
              <ModelTab draft={draft} setDraft={setDraft} providers={modelProviders} degradedProvider={!!degradedProvider} />
            )}
            {tab === "tools" && (
              <ToolsTab draft={draft} setDraft={setDraft} allTools={allTools} connections={connections} workflows={workflows} />
            )}
            {tab === "knowledge" && (
              <KnowledgeTab draft={draft} setDraft={setDraft} knowledgeSources={knowledgeSources} />
            )}
            {tab === "memory" && (
              <MemoryTab draft={draft} setDraft={setDraft} />
            )}
            {tab === "policies" && (
              <PoliciesTab draft={draft} setDraft={setDraft} />
            )}
            {tab === "escalation" && (
              <EscalationTab draft={draft} setDraft={setDraft} isVoice={agent.type === "voice"} />
            )}
            {tab === "channels" && agent.type === "voice" && (
              <ChannelsTab draft={draft} setDraft={setDraft} voiceChannels={voiceChannels} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---- Tabs ----

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="space-y-3"><h3 className="text-sm font-semibold">{title}</h3>{children}</div>
}

function OverviewTab({ agent, draft, setDraft }: { agent: Agent; draft: Agent; setDraft: (a: Agent) => void }) {
  const { data: readiness } = useQuery({
    queryKey: ["agentReadiness", agent.id],
    queryFn: () => api.agents.readiness(agent.id),
  })
  return (
    <div className="space-y-6">
      <Section title="Details">
        <div className="space-y-2">
          <Label>Name</Label>
          <Input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea rows={2} value={draft.description || ""} onChange={e => setDraft({ ...draft, description: e.target.value })} />
        </div>
      </Section>
      <Section title="Summary">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><p className="text-muted-foreground text-xs">Type</p><p className="capitalize">{agent.type}</p></div>
          <div><p className="text-muted-foreground text-xs">Current version</p><p>v{agent.currentVersion}</p></div>
          <div><p className="text-muted-foreground text-xs">Model</p><p>{agent.modelConfig.provider} / {agent.modelConfig.model}</p></div>
          <div><p className="text-muted-foreground text-xs">Knowledge sources</p><p>{agent.knowledgeSourceIds.length}</p></div>
          <div><p className="text-muted-foreground text-xs">Tools</p><p>{agent.toolIds.length}</p></div>
          <div><p className="text-muted-foreground text-xs">Workflows</p><p>{agent.workflowIds.length}</p></div>
          <div><p className="text-muted-foreground text-xs">Connections</p><p>{agent.connectionIds.length}</p></div>
        </div>
      </Section>
      <Section title="Readiness">
        <div className="rounded-lg border border-border p-3">
          {readiness ? readiness.map(c => <ReadinessRow key={c.id} check={c} />) : <p className="text-sm text-muted-foreground">Checking...</p>}
        </div>
      </Section>
    </div>
  )
}

function InstructionsTab({ draft, setDraft }: { draft: Agent; setDraft: (a: Agent) => void }) {
  const [confirmTemplate, setConfirmTemplate] = React.useState<string | null>(null)
  const applyTemplate = (key: string) => {
    if (draft.instructions.trim().length > 0 && !confirmTemplate) {
      setConfirmTemplate(key)
      return
    }
    setDraft({ ...draft, instructions: INSTRUCTION_TEMPLATES[key] })
    setConfirmTemplate(null)
  }
  return (
    <div className="space-y-4">
      <Section title="Starter templates">
        <div className="flex flex-wrap gap-2">
          {Object.keys(INSTRUCTION_TEMPLATES).map(key => (
            <Button key={key} variant="outline" size="sm" onClick={() => applyTemplate(key)}>{key}</Button>
          ))}
        </div>
        {confirmTemplate && (
          <div className="rounded-md bg-warning/10 text-warning-foreground p-3 text-sm flex items-center justify-between">
            <span>Overwrite existing instructions with the "{confirmTemplate}" template?</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setConfirmTemplate(null)}>Cancel</Button>
              <Button size="sm" onClick={() => applyTemplate(confirmTemplate)}>Overwrite</Button>
            </div>
          </div>
        )}
      </Section>
      <Section title="Instructions">
        <Textarea
          rows={16}
          className="font-mono text-sm"
          value={draft.instructions}
          onChange={e => setDraft({ ...draft, instructions: e.target.value })}
          placeholder="Describe the agent's responsibilities, boundaries, and escalation rules..."
        />
      </Section>
    </div>
  )
}

function ModelTab({ draft, setDraft, providers, degradedProvider }: { draft: Agent; setDraft: (a: Agent) => void; providers: any[] | undefined; degradedProvider: boolean }) {
  const provider = providers?.find(p => p.id === draft.modelConfig.provider)
  const toolCount = draft.toolIds.length
  const estLow = (0.02 + toolCount * 0.01).toFixed(2)
  const estHigh = (0.05 + toolCount * 0.02).toFixed(2)
  return (
    <div className="space-y-6">
      <Section title="Provider & model">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Provider</Label>
            <Select value={draft.modelConfig.provider} onChange={e => setDraft({ ...draft, modelConfig: { ...draft.modelConfig, provider: e.target.value, model: providers?.find(p => p.id === e.target.value)?.models[0]?.id || draft.modelConfig.model } })}>
              {providers?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Model</Label>
            <Select value={draft.modelConfig.model} onChange={e => setDraft({ ...draft, modelConfig: { ...draft.modelConfig, model: e.target.value } })}>
              {provider?.models.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </div>
        </div>
        {degradedProvider && (
          <div className="rounded-md bg-warning/10 text-warning-foreground p-3 text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Provider currently degraded.
          </div>
        )}
      </Section>
      <Section title="Generation settings">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Temperature</Label>
            <Input type="number" min={0} max={2} step={0.1} value={draft.modelConfig.temperature ?? 0.3}
              onChange={e => setDraft({ ...draft, modelConfig: { ...draft.modelConfig, temperature: parseFloat(e.target.value) } })} />
          </div>
          <div className="space-y-2">
            <Label>Max output tokens</Label>
            <Input type="number" min={128} step={128} value={draft.modelConfig.maxOutputTokens ?? 2048}
              onChange={e => setDraft({ ...draft, modelConfig: { ...draft.modelConfig, maxOutputTokens: parseInt(e.target.value) } })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Response format</Label>
          <Select value={draft.modelConfig.responseFormat || "text"} onChange={e => setDraft({ ...draft, modelConfig: { ...draft.modelConfig, responseFormat: e.target.value as any } })}>
            <option value="text">Text</option>
            <option value="json">JSON</option>
            <option value="structured">Structured</option>
          </Select>
        </div>
      </Section>
      <Section title="Cost estimate">
        <p className="text-sm">Estimated agent interaction cost: <span className="font-medium">{formatCurrency(parseFloat(estLow))} – {formatCurrency(parseFloat(estHigh))}</span></p>
      </Section>
    </div>
  )
}

function ToolsTab({ draft, setDraft, allTools, connections, workflows }: { draft: Agent; setDraft: (a: Agent) => void; allTools: any[] | undefined; connections: any[] | undefined; workflows: any[] | undefined }) {
  const [search, setSearch] = React.useState("")
  const filtered = (allTools || []).filter(t => t.name.toLowerCase().includes(search.toLowerCase()))
  const toggle = (id: string) => {
    const has = draft.toolIds.includes(id)
    setDraft({ ...draft, toolIds: has ? draft.toolIds.filter(x => x !== id) : [...draft.toolIds, id] })
  }
  const connectionHealth = (connId?: string) => connections?.find(c => c.id === connId)?.status
  const workflowName = (workflowId?: string) => workflows?.find(w => w.id === workflowId)?.name
  return (
    <div className="space-y-4">
      <Input placeholder="Search tools..." value={search} onChange={e => setSearch(e.target.value)} />
      <Section title={`Enabled tools (${draft.toolIds.length})`}>
        <div className="space-y-2">
          {filtered.map(tool => {
            const enabled = draft.toolIds.includes(tool.id)
            const health = connectionHealth(tool.connectionId)
            return (
              <div key={tool.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{tool.name}</p>
                  <p className="text-xs text-muted-foreground">{tool.description}</p>
                  {tool.type === "connection_action" && (
                    <Badge variant={health === "connected" ? "success" : "danger"} className="mt-1 text-[10px]">
                      {health === "connected" ? "Healthy" : health === "expired" ? "Disconnected" : health || "Unknown"}
                    </Badge>
                  )}
                  {tool.type === "workflow" && <Badge variant="outline" className="mt-1 text-[10px]">Workflow{workflowName(tool.workflowId) ? `: ${workflowName(tool.workflowId)}` : ""}</Badge>}
                </div>
                <Switch checked={enabled} onCheckedChange={() => toggle(tool.id)} disabled={tool.type === "connection_action" && health !== "connected"} />
              </div>
            )
          })}
        </div>
      </Section>
    </div>
  )
}

function KnowledgeTab({ draft, setDraft, knowledgeSources }: { draft: Agent; setDraft: (a: Agent) => void; knowledgeSources: any[] | undefined }) {
  const toggle = (id: string) => {
    const has = draft.knowledgeSourceIds.includes(id)
    setDraft({ ...draft, knowledgeSourceIds: has ? draft.knowledgeSourceIds.filter(x => x !== id) : [...draft.knowledgeSourceIds, id] })
  }
  return (
    <div className="space-y-4">
      <Section title="Knowledge sources">
        <div className="space-y-2">
          {knowledgeSources?.map(source => (
            <div key={source.id} className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">{source.name}</p>
                <p className="text-xs text-muted-foreground">{source.documentCount} documents · {source.status}</p>
              </div>
              <Switch checked={draft.knowledgeSourceIds.includes(source.id)} onCheckedChange={() => toggle(source.id)} />
            </div>
          ))}
        </div>
      </Section>
      <Section title="Retrieval settings">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2"><Label>Top K</Label><Input type="number" defaultValue={5} /></div>
          <div className="space-y-2"><Label>Minimum confidence</Label><Input type="number" step={0.05} defaultValue={0.6} /></div>
        </div>
      </Section>
    </div>
  )
}

function MemoryTab({ draft, setDraft }: { draft: Agent; setDraft: (a: Agent) => void }) {
  const mem = draft.memoryConfig || { enabled: false, scope: "conversation" as const }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <div><p className="text-sm font-medium">Enable memory</p><p className="text-xs text-muted-foreground">Overrides the workspace memory default for this agent.</p></div>
        <Switch checked={mem.enabled} onCheckedChange={(v) => setDraft({ ...draft, memoryConfig: { ...mem, enabled: v } })} />
      </div>
      <div className="space-y-2">
        <Label>Scope</Label>
        <Select value={mem.scope} onChange={e => setDraft({ ...draft, memoryConfig: { ...mem, scope: e.target.value as any } })} disabled={!mem.enabled}>
          <option value="conversation">Conversation</option>
          <option value="agent">Agent</option>
          <option value="workspace">Workspace</option>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Retention (days)</Label>
        <Input type="number" value={mem.retentionDays ?? 30} disabled={!mem.enabled}
          onChange={e => setDraft({ ...draft, memoryConfig: { ...mem, retentionDays: parseInt(e.target.value) } })} />
      </div>
    </div>
  )
}

const APPROVAL_ACTIONS = ["Sending refunds", "Deleting records", "Publishing content", "Sending external messages", "Running production changes"]

function PoliciesTab({ draft, setDraft }: { draft: Agent; setDraft: (a: Agent) => void }) {
  const policy = draft.policyConfig || {}
  const approvals = policy.requireHumanApprovalFor || []
  const toggleApproval = (action: string) => {
    const has = approvals.includes(action)
    setDraft({ ...draft, policyConfig: { ...policy, requireHumanApprovalFor: has ? approvals.filter(a => a !== action) : [...approvals, action] } })
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <p className="text-sm font-medium">Require verification</p>
        <Switch checked={!!policy.requireVerification} onCheckedChange={v => setDraft({ ...draft, policyConfig: { ...policy, requireVerification: v } })} />
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <p className="text-sm font-medium">Allow external actions</p>
        <Switch checked={!!policy.allowExternalActions} onCheckedChange={v => setDraft({ ...draft, policyConfig: { ...policy, allowExternalActions: v } })} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Maximum tool calls</Label>
          <Input type="number" value={policy.maxToolCalls ?? 5} onChange={e => setDraft({ ...draft, policyConfig: { ...policy, maxToolCalls: parseInt(e.target.value) } })} />
        </div>
        <div className="space-y-2">
          <Label>Maximum execution duration (s)</Label>
          <Input type="number" value={policy.maxRunDurationSeconds ?? 120} onChange={e => setDraft({ ...draft, policyConfig: { ...policy, maxRunDurationSeconds: parseInt(e.target.value) } })} />
        </div>
      </div>
      <Section title="Require human approval before">
        <div className="space-y-2">
          {APPROVAL_ACTIONS.map(action => (
            <label key={action} className="flex items-center justify-between rounded-lg border border-border p-3 cursor-pointer">
              <span className="text-sm">{action}</span>
              <Switch checked={approvals.includes(action)} onCheckedChange={() => toggleApproval(action)} />
            </label>
          ))}
        </div>
      </Section>
    </div>
  )
}

const ESCALATION_TRIGGERS = [
  { key: "low_confidence", label: "Low confidence" },
  { key: "tool_failure", label: "Tool failure" },
  { key: "policy_boundary", label: "Policy boundary" },
  { key: "user_request", label: "User asks for human" },
  { key: "high_risk_action", label: "High-risk action" },
] as const

function EscalationTab({ draft, setDraft, isVoice }: { draft: Agent; setDraft: (a: Agent) => void; isVoice: boolean }) {
  const esc = draft.escalationConfig || { enabled: false, triggers: [], destination: "human_action" as const }
  const toggleTrigger = (key: string) => {
    const has = esc.triggers.includes(key as any)
    setDraft({ ...draft, escalationConfig: { ...esc, triggers: has ? esc.triggers.filter(t => t !== key) as any : [...esc.triggers, key] as any } })
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <p className="text-sm font-medium">Enable escalation</p>
        <Switch checked={esc.enabled} onCheckedChange={v => setDraft({ ...draft, escalationConfig: { ...esc, enabled: v } })} />
      </div>
      <Section title="Triggers">
        <div className="space-y-2">
          {ESCALATION_TRIGGERS.map(t => (
            <label key={t.key} className="flex items-center justify-between rounded-lg border border-border p-3 cursor-pointer">
              <span className="text-sm">{t.label}</span>
              <Switch checked={esc.triggers.includes(t.key)} onCheckedChange={() => toggleTrigger(t.key)} disabled={!esc.enabled} />
            </label>
          ))}
        </div>
      </Section>
      <div className="space-y-2">
        <Label>Destination</Label>
        <Select value={esc.destination} disabled={!esc.enabled} onChange={e => setDraft({ ...draft, escalationConfig: { ...esc, destination: e.target.value as any } })}>
          <option value="human_action">Human Action Centre</option>
          {isVoice && <option value="voice_transfer">Transfer call</option>}
          <option value="abort">Stop agent</option>
        </Select>
      </div>
    </div>
  )
}

const SILENCE_OPTIONS = [5, 10, 20, 30]
const VOICE_OPTIONS = ["Aria", "Nova", "Sage", "Ember"]
const LANGUAGE_OPTIONS = ["English", "Hindi"]

function ChannelsTab({ draft, setDraft, voiceChannels }: { draft: Agent; setDraft: (a: Agent) => void; voiceChannels: any[] | undefined }) {
  const vc = draft.voiceConfig || { voice: "Aria", language: "English", inboundEnabled: true, outboundEnabled: false }
  const channel = voiceChannels?.find(c => c.id === vc.channelId)
  return (
    <div className="space-y-6">
      <Section title="Voice channel">
        {(!voiceChannels || voiceChannels.length === 0) ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-sm space-y-2">
            <p>No voice channel available.</p>
            <p className="text-muted-foreground">Configure a voice channel before activating this agent.</p>
            <Button variant="outline" size="sm" onClick={() => window.open("/app/connections/voice", "_self")}>Configure voice channel</Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Select value={vc.channelId || ""} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, channelId: e.target.value || undefined } })}>
              <option value="">No channel selected</option>
              {voiceChannels.map(c => <option key={c.id} value={c.id}>{c.name} · {c.phoneNumber} · {c.provider}</option>)}
            </Select>
            {channel && <Badge variant={channel.status === "connected" ? "success" : "danger"}>{channel.status}</Badge>}
          </div>
        )}
      </Section>

      <Section title="Voice behavior">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Voice</Label>
            <Select value={vc.voice} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, voice: e.target.value } })}>
              {VOICE_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Language</Label>
            <Select value={vc.language} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, language: e.target.value } })}>
              {LANGUAGE_OPTIONS.map(l => <option key={l} value={l}>{l}</option>)}
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Opening greeting</Label>
          <Textarea rows={2} value={vc.greeting || ""} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, greeting: e.target.value } })} />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <p className="text-sm font-medium">Allow caller interruption</p>
          <Switch checked={!!vc.interruptionEnabled} onCheckedChange={v => setDraft({ ...draft, voiceConfig: { ...vc, interruptionEnabled: v } })} />
        </div>
        <div className="space-y-2">
          <Label>Silence timeout</Label>
          <Select value={String(vc.silenceTimeoutSeconds || 10)} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, silenceTimeoutSeconds: parseInt(e.target.value) } })}>
            {SILENCE_OPTIONS.map(s => <option key={s} value={s}>{s} seconds</option>)}
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Maximum call duration (minutes)</Label>
          <Input type="number" value={vc.maxCallDurationMinutes ?? 10} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, maxCallDurationMinutes: parseInt(e.target.value) } })} />
        </div>
      </Section>

      <Section title="Inbound / Outbound">
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <p className="text-sm font-medium">Accept inbound calls</p>
          <Switch checked={vc.inboundEnabled} onCheckedChange={v => setDraft({ ...draft, voiceConfig: { ...vc, inboundEnabled: v } })} />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <p className="text-sm font-medium">Allow outbound calls</p>
          <Switch checked={vc.outboundEnabled} onCheckedChange={v => setDraft({ ...draft, voiceConfig: { ...vc, outboundEnabled: v } })} />
        </div>
      </Section>

      <Section title="Human transfer">
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <p className="text-sm font-medium">Transfer to human</p>
          <Switch
            checked={!!vc.transferConfig?.enabled}
            onCheckedChange={v => setDraft({ ...draft, voiceConfig: { ...vc, transferConfig: { enabled: v, triggers: vc.transferConfig?.triggers || ["user_request"], destinationType: "human_action", destinationLabel: vc.transferConfig?.destinationLabel || "Human Action Centre" } } })}
          />
        </div>
        {vc.transferConfig?.enabled && (
          <div className="space-y-2">
            <Label>Destination</Label>
            <Input value={vc.transferConfig.destinationLabel || ""} onChange={e => setDraft({ ...draft, voiceConfig: { ...vc, transferConfig: { ...vc.transferConfig!, destinationLabel: e.target.value } } })} />
          </div>
        )}
      </Section>
    </div>
  )
}
