import { apiDelete, apiGet, apiPatch, apiPost, mutationKey } from "./http"
import type {
  Artifact,
  DashboardOverview,
  DashboardSummary,
  IncomingEvent,
  Member,
  Profile,
  Project,
  ProjectFile,
  Run,
  Session,
  TestResult,
  Trigger,
  WebhookEndpoint,
  Workflow,
  Workspace,
  WorkspaceRole,
} from "./types"

type AnyRecord = Record<string, any>

export async function getDashboardSummary(fallback: DashboardSummary): Promise<DashboardSummary> {
  const [workflows, runs] = await Promise.all([
    getWorkflows().catch(() => []),
    getRuns().catch(() => []),
  ])
  const completed = runs.filter((run) => run.status === "completed").length
  return {
    ...fallback,
    activeWorkflows: workflows.filter((workflow) => workflow.status === "active").length,
    runsToday: runs.length,
    successRate: runs.length ? Math.round((completed / runs.length) * 100) : fallback.successRate,
    recentWorkflows: workflows.slice(0, 5),
    recentRuns: runs.slice(0, 5),
  }
}

export async function getDashboardOverview(fallback: DashboardOverview): Promise<DashboardOverview> {
  const [workflows, runs] = await Promise.all([
    getWorkflows().catch(() => []),
    getRuns().catch(() => []),
  ])
  return {
    ...fallback,
    metrics: {
      activeWorkflows: workflows.filter((workflow) => workflow.status === "active").length,
      runsToday: runs.length,
      successRate: runs.length
        ? Math.round((runs.filter((run) => run.status === "completed").length / runs.length) * 100)
        : fallback.metrics.successRate,
      needsAttention: fallback.metrics.needsAttention,
    },
    liveRuns: runs.filter((run) => run.status === "running" || run.status === "waiting").slice(0, 5),
    projectBuilds: runs.filter((run) => run.mode === "project").slice(0, 5),
  }
}

export async function getWorkspaces(): Promise<Workspace[]> {
  const body = await apiGet<unknown>("/api/v1/workspaces")
  return asArray(body, "workspaces").map(mapWorkspace)
}

export async function createWorkspace(data: { name: string; slug: string }): Promise<Workspace> {
  const body = await apiPost<unknown>("/api/v1/workspaces", { name: data.name }, {
    idempotencyKey: mutationKey("workspace-create"),
  })
  return mapWorkspace(body)
}

export async function updateWorkspace(id: string, data: Partial<Workspace>): Promise<Workspace> {
  const current = await apiGet<unknown>(`/api/v1/workspaces/${encodeURIComponent(id)}`)
  const body = await apiPatch<unknown>(
    `/api/v1/workspaces/${encodeURIComponent(id)}`,
    { name: data.name },
    { ifMatch: etagFromWorkspace(current) },
  )
  return mapWorkspace(body)
}

export async function getMembers(): Promise<Member[]> {
  const body = await apiGet<unknown>("/api/v1/members")
  return asArray(body, "members").map(mapMember)
}

export async function inviteMember(email: string, role: WorkspaceRole): Promise<Member> {
  const body = await apiPost<unknown>("/api/v1/members", { email, role }, {
    idempotencyKey: mutationKey("member-invite"),
  })
  return mapMember(body)
}

export async function removeMember(memberId: string): Promise<void> {
  await apiDelete(`/api/v1/members/${encodeURIComponent(memberId)}`)
}

export async function getProfile(fallback: Profile): Promise<Profile> {
  const body = await apiPost<{ userId?: string }>("/api/v1/auth/refresh")
  return { ...fallback, id: body.userId ?? fallback.id }
}

export async function getSessions(): Promise<Session[]> {
  const body = await apiGet<unknown>("/api/v1/auth/sessions")
  return asArray(body, "sessions").map(mapSession)
}

export async function revokeSession(sessionId: string): Promise<void> {
  await apiDelete(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`)
}

export async function getWorkflows(): Promise<Workflow[]> {
  const body = await apiGet<unknown>("/api/v1/workflows")
  return asArray(body, "workflows").map(mapWorkflow)
}

export async function getWorkflow(id: string): Promise<Workflow> {
  return mapWorkflow(await apiGet<unknown>(`/api/v1/workflows/${encodeURIComponent(id)}`))
}

export async function createWorkflow(goal: string): Promise<Workflow> {
  return mapWorkflow(await apiPost<unknown>("/api/v1/workflows", { goal }, {
    idempotencyKey: mutationKey("workflow-create"),
  }))
}

export async function saveWorkflowGraph(id: string, graph: { nodes: any[]; edges: any[] }): Promise<void> {
  await apiPatch(`/api/v1/workflows/${encodeURIComponent(id)}`, graph, {
    idempotencyKey: mutationKey("workflow-save"),
  })
}

export async function workflowAction(id: string, action: string, body: unknown = {}): Promise<unknown> {
  return apiPost(`/api/v1/workflows/${encodeURIComponent(id)}/actions/${action}`, body, {
    idempotencyKey: mutationKey(`workflow-${action}`),
  })
}

export async function getRuns(): Promise<Run[]> {
  const body = await apiGet<unknown>("/api/v1/runs")
  return asArray(body, "runs").map(mapRun)
}

export async function getRun(id: string): Promise<Run> {
  const body = await apiGet<unknown>(`/api/v1/runs/${encodeURIComponent(id)}`)
  return mapRun((body as AnyRecord)?.run ?? body)
}

export async function retryRun(id: string): Promise<Run> {
  await apiPost(`/api/v1/runs/${encodeURIComponent(id)}/actions/retry-node`, {}, {
    idempotencyKey: mutationKey("run-retry"),
  })
  return getRun(id)
}

export async function stopRun(id: string): Promise<void> {
  await apiPost(`/api/v1/runs/${encodeURIComponent(id)}/actions/cancel`, {}, {
    idempotencyKey: mutationKey("run-cancel"),
  })
}

export async function getArtifact(id: string): Promise<Artifact> {
  return mapArtifact(await apiGet<unknown>(`/api/v1/artifacts/${encodeURIComponent(id)}`))
}

export async function getArtifactsByRun(runId: string): Promise<Artifact[]> {
  const run = await apiGet<AnyRecord>(`/api/v1/runs/${encodeURIComponent(runId)}`)
  return asArray(run, "artifacts").map(mapArtifact)
}

export async function getProjects(): Promise<Project[]> {
  const body = await apiGet<unknown>("/api/v1/projects")
  return asArray(body, "projects").map(mapProject)
}

export async function getProject(id: string): Promise<Project> {
  return mapProject(await apiGet<unknown>(`/api/v1/projects/${encodeURIComponent(id)}`))
}

export async function createProject(goal: string): Promise<Project> {
  return mapProject(await apiPost<unknown>("/api/v1/projects", { brief: goal }, {
    idempotencyKey: mutationKey("project-create"),
  }))
}

export async function getProjectBuild(id: string): Promise<Run> {
  const body = await apiGet<unknown>(`/api/v1/projects/${encodeURIComponent(id)}/builds`)
  return mapRun(asArray(body, "builds")[0] ?? body)
}

export async function startProjectBuild(id: string): Promise<{ runId: string }> {
  const body = await apiPost<AnyRecord>(`/api/v1/projects/${encodeURIComponent(id)}/builds`, {}, {
    idempotencyKey: mutationKey("project-build"),
  })
  return { runId: String(body.run_id ?? body.runId ?? body.build_id ?? body.id ?? "") }
}

export async function approveProjectPlan(id: string): Promise<void> {
  await apiPost(`/api/v1/projects/${encodeURIComponent(id)}/plan/actions/approve`, {}, {
    idempotencyKey: mutationKey("project-plan-approve"),
  })
}

export async function getProjectFiles(id: string): Promise<ProjectFile[]> {
  const body = await apiGet<unknown>(`/api/v1/projects/${encodeURIComponent(id)}/repository`)
  return asArray(body, "files").map(mapProjectFile)
}

export async function getProjectTests(id: string): Promise<TestResult[]> {
  const body = await apiGet<unknown>(`/api/v1/projects/${encodeURIComponent(id)}/tests`)
  return asArray(body, "tests").map(mapTest)
}

export async function getProjectAudit(id: string): Promise<{ category: string; status: string; message: string }[]> {
  const body = await apiGet<unknown>(`/api/v1/projects/${encodeURIComponent(id)}/audit-results`)
  return asArray(body, "results").map((item) => ({
    category: String(item.category ?? item.type ?? "Audit"),
    status: String(item.status ?? item.result ?? "unknown"),
    message: String(item.message ?? item.summary ?? ""),
  }))
}

export async function getProjectPreview(id: string): Promise<{ url: string; status: string }> {
  const body = await apiGet<AnyRecord>(`/api/v1/projects/${encodeURIComponent(id)}/previews`)
  const preview = asArray(body, "previews")[0] ?? body
  return { url: String(preview.url ?? preview.preview_url ?? "about:blank"), status: String(preview.status ?? "ready") }
}

export async function getTriggers(workflowId: string): Promise<Trigger[]> {
  const body = await apiGet<unknown>(`/api/v1/triggers?workflowId=${encodeURIComponent(workflowId)}`)
  return asArray(body, "triggers").map(mapTrigger)
}

export async function getTrigger(id: string): Promise<Trigger> {
  return mapTrigger(await apiGet<unknown>(`/api/v1/triggers/${encodeURIComponent(id)}`))
}

export async function createTrigger(data: Partial<Trigger>): Promise<Trigger> {
  const body = await apiPost<AnyRecord>("/api/v1/triggers", backendTrigger(data), {
    idempotencyKey: mutationKey("trigger-create"),
  })
  return mapTrigger(body.trigger ?? body)
}

export async function updateTrigger(id: string, data: Partial<Trigger>): Promise<Trigger> {
  const current = await getTrigger(id)
  return mapTrigger(await apiPatch(`/api/v1/triggers/${encodeURIComponent(id)}/status`, { status: data.enabled === false ? "disabled" : data.status }, {
    idempotencyKey: mutationKey("trigger-status"),
    ifMatch: `"${current.updatedAt}"`,
  }))
}

export async function testTrigger(id: string): Promise<{ success: boolean; message: string; eventId?: string }> {
  const body = await apiPost<AnyRecord>(`/api/v1/triggers/${encodeURIComponent(id)}/actions/test`, {}, {
    idempotencyKey: mutationKey("trigger-test"),
  })
  return { success: true, message: "Trigger test accepted.", eventId: asString(body.eventId ?? body.event_id) }
}

export async function enableTrigger(id: string): Promise<Trigger> {
  return mapTrigger(await apiPost(`/api/v1/triggers/${encodeURIComponent(id)}/actions/enable`, {}, {
    idempotencyKey: mutationKey("trigger-enable"),
  }))
}

export async function disableTrigger(id: string): Promise<Trigger> {
  return updateTrigger(id, { status: "configured", enabled: false })
}

export async function getEvents(filters?: any): Promise<IncomingEvent[]> {
  const query = new URLSearchParams(filters ?? {})
  const body = await apiGet<unknown>(`/api/v1/events${query.size ? `?${query}` : ""}`)
  return asArray(body, "events").map(mapEvent)
}

export async function getEvent(id: string): Promise<IncomingEvent> {
  return mapEvent(await apiGet<unknown>(`/api/v1/events/${encodeURIComponent(id)}`))
}

export async function getWebhooks(): Promise<WebhookEndpoint[]> {
  return []
}

function asArray(value: unknown, key: string): AnyRecord[] {
  if (Array.isArray(value)) return value as AnyRecord[]
  const record = (value ?? {}) as AnyRecord
  if (Array.isArray(record[key])) return record[key]
  if (Array.isArray(record.data)) return record.data
  if (Array.isArray(record.items)) return record.items
  return []
}

function mapWorkspace(value: unknown): Workspace {
  const item = value as AnyRecord
  const name = String(item.name ?? "Workspace")
  return {
    id: asString(item.id ?? item.workspace_id),
    name,
    slug: String(item.slug ?? slugify(name)),
    role: mapRole(item.role ?? item.roles?.[0]),
    memberCount: Number(item.memberCount ?? item.member_count ?? 0),
    createdAt: asDate(item.createdAt ?? item.created_at ?? item.updatedAt ?? item.updated_at),
  }
}

function mapMember(value: unknown): Member {
  const item = value as AnyRecord
  const email = String(item.email ?? item.invited_email ?? "")
  return {
    id: asString(item.id ?? item.user_id ?? item.memberId),
    name: String(item.name ?? item.displayName ?? item.display_name ?? email.split("@")[0] ?? "Member"),
    email,
    role: mapRole(item.role),
    status: String(item.status ?? "active") as Member["status"],
    joinedAt: asDate(item.joinedAt ?? item.joined_at ?? item.createdAt ?? item.created_at),
    avatarUrl: item.avatarUrl ?? item.avatar_url,
  }
}

function mapSession(value: unknown): Session {
  const item = value as AnyRecord
  return {
    id: asString(item.id ?? item.sessionId ?? item.session_id),
    device: String(item.device ?? item.deviceInfo?.device ?? "Unknown device"),
    browser: String(item.browser ?? item.deviceInfo?.browser ?? item.deviceInfo?.userAgent ?? "Unknown browser"),
    location: String(item.location ?? "Unknown"),
    ip: String(item.ip ?? ""),
    lastActive: asDate(item.lastActive ?? item.last_active_at ?? item.createdAt ?? item.created_at),
    isCurrent: Boolean(item.isCurrent ?? item.is_current ?? false),
  }
}

function mapWorkflow(value: unknown): Workflow {
  const item = value as AnyRecord
  return {
    id: asString(item.id ?? item.workflow_id),
    name: String(item.name ?? item.title ?? item.goal ?? "Untitled workflow"),
    description: item.description ?? item.summary,
    status: mapWorkflowStatus(item.status),
    runs: Number(item.runs ?? item.run_count ?? 0),
    successRate: Number(item.successRate ?? item.success_rate ?? 0),
    updatedAt: asDate(item.updatedAt ?? item.updated_at ?? item.createdAt ?? item.created_at),
  }
}

function mapRun(value: unknown): Run {
  const item = value as AnyRecord
  const workflowId = item.workflowId ?? item.workflow_id
  const projectId = item.projectId ?? item.project_id
  return {
    id: asString(item.id ?? item.run_id ?? item.build_id),
    workflowId,
    workflowName: item.workflowName ?? item.workflow_name,
    projectId,
    projectName: item.projectName ?? item.project_name,
    mode: projectId ? "project" : "workflow",
    status: mapRunStatus(item.status),
    startedAt: item.startedAt ?? item.started_at,
    completedAt: item.completedAt ?? item.completed_at,
    durationMs: item.durationMs ?? item.duration_ms,
    nodeCount: item.nodeCount ?? item.node_count,
    currentNodeId: item.currentNodeId ?? item.current_node_id,
    createdAt: asDate(item.createdAt ?? item.created_at ?? item.startedAt ?? item.started_at),
  }
}

function mapProject(value: unknown): Project {
  const item = value as AnyRecord
  const brief = item.brief
  return {
    id: asString(item.id ?? item.project_id),
    name: String(item.name ?? item.title ?? (typeof brief === "string" ? brief.slice(0, 60) : "Untitled project")),
    status: mapProjectStatus(item.status),
    brief: typeof brief === "object" ? brief : brief ? { goal: String(brief), primaryUsers: "", coreCapabilities: [] } : undefined,
    plan: item.plan,
    createdAt: asDate(item.createdAt ?? item.created_at),
    updatedAt: asDate(item.updatedAt ?? item.updated_at ?? item.createdAt ?? item.created_at),
  }
}

function mapArtifact(value: unknown): Artifact {
  const item = value as AnyRecord
  return {
    id: asString(item.id ?? item.artifact_id),
    runId: asString(item.runId ?? item.run_id),
    nodeId: item.nodeId ?? item.node_id,
    name: String(item.name ?? item.filename ?? "Artifact"),
    type: String(item.type ?? "file") as Artifact["type"],
    mimeType: item.mimeType ?? item.mime_type,
    sizeBytes: item.sizeBytes ?? item.size_bytes,
    createdAt: asDate(item.createdAt ?? item.created_at),
    previewUrl: item.previewUrl ?? item.preview_url,
    downloadUrl: item.downloadUrl ?? item.download_url,
    metadata: item.metadata,
  }
}

function mapProjectFile(value: unknown): ProjectFile {
  const item = value as AnyRecord
  const path = String(item.path ?? item.file_path ?? item.name ?? "")
  return {
    id: asString(item.id ?? path),
    path,
    name: String(item.name ?? path.split("/").pop() ?? path),
    type: String(item.type ?? "file") as ProjectFile["type"],
    language: item.language,
    status: item.status,
    content: item.content ?? item.diff,
  }
}

function mapTest(value: unknown): TestResult {
  const item = value as AnyRecord
  return {
    id: asString(item.id ?? item.test_id),
    name: String(item.name ?? item.title ?? "Test"),
    suite: item.suite,
    status: String(item.status ?? item.result ?? "skipped") as TestResult["status"],
    durationMs: item.durationMs ?? item.duration_ms,
    error: item.error ?? item.message,
  }
}

function mapTrigger(value: unknown): Trigger {
  const item = value as AnyRecord
  const status = String(item.status ?? "needs_configuration")
  return {
    id: asString(item.id ?? item.trigger_id),
    workflowId: asString(item.workflowId ?? item.workflow_id),
    type: String(item.type ?? "webhook") as Trigger["type"],
    name: String(item.name ?? "Trigger"),
    enabled: Boolean(item.enabled ?? status === "active"),
    status: (status === "active" ? "configured" : status) as Trigger["status"],
    config: item.config ?? {},
    lastTriggeredAt: item.lastTriggeredAt ?? item.last_triggered_at,
    lastTestedAt: item.lastTestedAt ?? item.last_tested_at,
    createdAt: asDate(item.createdAt ?? item.created_at),
    updatedAt: asDate(item.updatedAt ?? item.updated_at ?? item.createdAt ?? item.created_at),
  }
}

function backendTrigger(data: Partial<Trigger>) {
  return {
    workspaceId: (data as AnyRecord).workspaceId,
    workflowId: data.workflowId,
    name: data.name,
    type: data.type,
    config: data.config ?? {},
  }
}

function mapEvent(value: unknown): IncomingEvent {
  const item = value as AnyRecord
  return {
    id: asString(item.id ?? item.event_id),
    source: String(item.source ?? "internal") as IncomingEvent["source"],
    type: String(item.type ?? item.event_type ?? "event"),
    status: String(item.status ?? "received") as IncomingEvent["status"],
    workflowId: item.workflowId ?? item.workflow_id,
    triggerId: item.triggerId ?? item.trigger_id,
    runId: item.runId ?? item.run_id,
    receivedAt: asDate(item.receivedAt ?? item.received_at ?? item.createdAt ?? item.created_at),
  }
}

function etagFromWorkspace(value: unknown) {
  const item = value as AnyRecord
  return `"${asDate(item.updatedAt ?? item.updated_at)}"`
}

function mapRole(value: unknown): WorkspaceRole {
  return value === "owner" || value === "admin" || value === "member" || value === "viewer"
    ? value
    : "member"
}

function mapWorkflowStatus(value: unknown): Workflow["status"] {
  return value === "active" || value === "paused" || value === "archived" ? value : "draft"
}

function mapRunStatus(value: unknown): Run["status"] {
  if (value === "pending") return "queued"
  if (value === "paused") return "waiting"
  if (value === "cancelled" || value === "failed" || value === "completed" || value === "running") return value
  return "queued"
}

function mapProjectStatus(value: unknown): Project["status"] {
  if (value === "planning" || value === "building" || value === "testing" || value === "completed" || value === "archived") return value
  if (value === "ready") return "ready"
  return "draft"
}

function asString(value: unknown) {
  return String(value ?? "")
}

function asDate(value: unknown) {
  return typeof value === "string" ? value : value instanceof Date ? value.toISOString() : new Date().toISOString()
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
}
