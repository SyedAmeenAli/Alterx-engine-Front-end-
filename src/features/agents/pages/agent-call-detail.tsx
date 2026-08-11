import { useParams, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, PhoneIncoming, PhoneOutgoing, ArrowRightLeft, Mic } from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/common/status-badge"
import { LoadingState } from "@/components/feedback/loading-state"
import { formatCurrency } from "@/lib/formatters"
import { cn } from "@/lib/utils"

export function AgentCallDetail() {
  const { agentId, callId } = useParams()
  const navigate = useNavigate()

  const { data: call, isLoading } = useQuery({ queryKey: queryKeys.voiceAgents.callDetail(callId!), queryFn: () => api.voiceAgents.calls.get(callId!), enabled: !!callId })

  if (isLoading || !call) return <LoadingState fullScreen />

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/app/agents/${agentId}/sessions`)}><ArrowLeft className="h-4 w-4" /></Button>
        <PageHeader title={`Call ${call.id}`} description={`${call.direction === "inbound" ? "Inbound" : "Outbound"} call · ${new Date(call.startedAt).toLocaleString()}`} />
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground mb-1">Status</p>
          <StatusBadge status={call.status === "transferred" ? "waiting" : call.status} />
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground mb-1">Direction</p>
          <Badge variant="outline" className="gap-1 capitalize">{call.direction === "inbound" ? <PhoneIncoming className="h-3 w-3" /> : <PhoneOutgoing className="h-3 w-3" />}{call.direction}</Badge>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground mb-1">Duration</p>
          <p className="text-sm font-medium">{call.durationSeconds ? `${call.durationSeconds}s` : "—"}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground mb-1">Cost</p>
          <p className="text-sm font-medium">{call.cost != null ? formatCurrency(call.cost) : "—"}</p>
        </div>
      </div>

      {call.transferredTo && (
        <div className="rounded-lg bg-warning/10 text-warning-foreground p-3 text-sm flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4" /> Transferred to {call.transferredTo}
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold mb-3">Recording</h3>
        <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground flex items-center gap-2">
          <Mic className="h-4 w-4" /> Recording unavailable in mock mode.
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-3">Transcript</h3>
        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          {call.transcript?.map(t => (
            <div key={t.id} className={cn("text-sm", t.speaker === "system" && "text-center text-xs italic text-muted-foreground")}>
              {t.speaker !== "system" && (
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{t.speaker} · {new Date(t.timestamp).toLocaleTimeString()}</p>
              )}
              <p>{t.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-3">Tool call timeline</h3>
        <div className="rounded-xl border border-border bg-surface divide-y divide-border">
          {call.toolCalls?.map(tc => (
            <div key={tc.id} className="flex items-center justify-between p-3 text-sm">
              <span>{tc.toolName}</span>
              <div className="flex items-center gap-3">
                <Badge variant={tc.status === "failed" ? "danger" : "success"} className="capitalize">{tc.status}</Badge>
                {tc.durationMs != null && <span className="text-xs text-muted-foreground">{tc.durationMs}ms</span>}
              </div>
            </div>
          ))}
          {(!call.toolCalls || call.toolCalls.length === 0) && <p className="p-3 text-sm text-muted-foreground">No tool calls recorded.</p>}
        </div>
      </div>

      {call.runId && (
        <Button variant="outline" onClick={() => navigate(`/app/runs/${call.runId}`)}>Open linked Run</Button>
      )}
    </div>
  )
}
