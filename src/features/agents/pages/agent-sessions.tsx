import { useParams, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, PhoneIncoming, PhoneOutgoing } from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/common/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LoadingState } from "@/components/feedback/loading-state"
import { EmptyState } from "@/components/feedback/empty-state"
import { formatCurrency } from "@/lib/formatters"
import { ListTree } from "lucide-react"

export function AgentSessions() {
  const { agentId } = useParams()
  const navigate = useNavigate()

  const { data: agent } = useQuery({ queryKey: queryKeys.agents.detail(agentId!), queryFn: () => api.agents.get(agentId!), enabled: !!agentId })

  if (!agent) return <LoadingState fullScreen />

  return agent.type === "voice"
    ? <VoiceCallHistory agentId={agentId!} agentName={agent.name} navigate={navigate} />
    : <GeneralSessions agentId={agentId!} agentName={agent.name} navigate={navigate} />
}

function GeneralSessions({ agentId, agentName, navigate }: { agentId: string; agentName: string; navigate: (p: string) => void }) {
  const { data: sessions, isLoading } = useQuery({ queryKey: queryKeys.agents.sessions(agentId), queryFn: () => api.agentSessions.list(agentId) })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/app/agents/${agentId}`)}><ArrowLeft className="h-4 w-4" /></Button>
        <PageHeader title={`${agentName} — Sessions`} description="Agent sessions across chat, voice, WhatsApp, and API channels." />
      </div>

      {isLoading ? <LoadingState fullScreen /> : (!sessions || sessions.length === 0) ? (
        <EmptyState icon={ListTree} title="No sessions yet" description="Sessions appear here once the agent starts handling real interactions." />
      ) : (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Session</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead className="text-right">Cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.id}{s.userLabel ? ` · ${s.userLabel}` : ""}</TableCell>
                  <TableCell><Badge variant="outline" className="capitalize">{s.channel}</Badge></TableCell>
                  <TableCell><StatusBadge status={s.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(s.startedAt).toLocaleString()}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{s.outcome || "—"}</TableCell>
                  <TableCell className="text-right">{s.cost != null ? formatCurrency(s.cost) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

function VoiceCallHistory({ agentId, agentName, navigate }: { agentId: string; agentName: string; navigate: (p: string) => void }) {
  const { data: calls, isLoading } = useQuery({ queryKey: queryKeys.voiceAgents.calls(agentId), queryFn: () => api.voiceAgents.calls.list(agentId) })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/app/agents/${agentId}`)}><ArrowLeft className="h-4 w-4" /></Button>
        <PageHeader title={`${agentName} — Calls`} description="Call history for this voice agent." />
      </div>

      {isLoading ? <LoadingState fullScreen /> : (!calls || calls.length === 0) ? (
        <EmptyState icon={PhoneIncoming} title="No calls yet" description="Calls will appear here once this voice agent starts handling them." />
      ) : (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Call</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead>Caller</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead className="text-right">Cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {calls.map(c => (
                <TableRow key={c.id} className="ax-row-hover cursor-pointer" onClick={() => navigate(`/app/agents/${agentId}/calls/${c.id}`)}>
                  <TableCell className="font-medium text-primary hover:underline">{c.id}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="gap-1 capitalize">
                      {c.direction === "inbound" ? <PhoneIncoming className="h-3 w-3" /> : <PhoneOutgoing className="h-3 w-3" />}
                      {c.direction}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{c.caller || c.recipient || "—"}</TableCell>
                  <TableCell><StatusBadge status={c.status === "transferred" ? "waiting" : c.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(c.startedAt).toLocaleString()}</TableCell>
                  <TableCell className="text-sm">{c.durationSeconds ? `${c.durationSeconds}s` : "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{c.outcome || "—"}</TableCell>
                  <TableCell className="text-right">{c.cost != null ? formatCurrency(c.cost) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
