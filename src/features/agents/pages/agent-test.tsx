import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation } from "@tanstack/react-query"
import { ArrowLeft, Loader2, CheckCircle2, XCircle, Clock, Wrench, BookOpen, ExternalLink } from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { Composer } from "@/components/conversation/Composer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LoadingState } from "@/components/feedback/loading-state"
import { formatCurrency } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import type { AgentTestResponse, AgentTraceEvent } from "@/api/types"

interface Turn {
  id: string
  role: "user" | "agent"
  text: string
  response?: AgentTestResponse
}

export function AgentTest() {
  const { agentId } = useParams()
  const navigate = useNavigate()
  const [turns, setTurns] = React.useState<Turn[]>([])
  const [lastResponse, setLastResponse] = React.useState<AgentTestResponse | null>(null)

  const { data: agent, isLoading } = useQuery({ queryKey: queryKeys.agents.detail(agentId!), queryFn: () => api.agents.get(agentId!), enabled: !!agentId })

  const testMutation = useMutation({
    mutationFn: (message: string) => api.agents.test(agentId!, { message }),
    onSuccess: (response, message) => {
      setTurns(prev => [...prev, { id: "u_" + Date.now(), role: "user", text: message }, { id: "a_" + Date.now(), role: "agent", text: response.message, response }])
      setLastResponse(response)
    },
  })

  if (isLoading || !agent) return <LoadingState fullScreen />

  return (
    <div className="flex h-[calc(100vh-4rem)] -m-6">
      <div className="flex flex-1 flex-col border-r border-border">
        <div className="border-b border-border px-6 py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/app/agents/${agentId}`)}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <h1 className="text-lg font-semibold">Test: {agent.name}</h1>
            <p className="text-xs text-muted-foreground">Deterministic mock responses — no real model calls.</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {turns.length === 0 && (
            <div className="text-sm text-muted-foreground">
              Try: "How do I reset my password?", "I need a refund", or "the connection failed" to see different scenarios.
            </div>
          )}
          {turns.map(turn => (
            <div key={turn.id} className={cn("max-w-2xl rounded-xl p-4 text-sm", turn.role === "user" ? "ml-auto bg-primary/10" : "bg-surface-raised border border-border")}>
              <p>{turn.text}</p>
              {turn.response && (
                <div className="mt-3 space-y-2 border-t border-border pt-3">
                  {turn.response.sources.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {turn.response.sources.map(s => (
                        <Badge key={s.id} variant="outline" className="gap-1 text-[10px]"><BookOpen className="h-3 w-3" />{s.sourceName}{s.confidence ? ` · ${Math.round(s.confidence * 100)}%` : ""}</Badge>
                      ))}
                    </div>
                  )}
                  {turn.response.toolCalls.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {turn.response.toolCalls.map(tc => (
                        <Badge key={tc.id} variant={tc.status === "failed" ? "danger" : "secondary"} className="gap-1 text-[10px]"><Wrench className="h-3 w-3" />{tc.toolName}</Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {turn.response.status === "waiting" && turn.response.humanActionId && (
                      <button className="flex items-center gap-1 text-primary hover:underline" onClick={() => navigate(`/app/human-actions/${turn.response!.humanActionId}`)}>
                        <Clock className="h-3 w-3" /> Waiting for approval · Open Human Action <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                    {turn.response.status === "failed" && (
                      <span className="flex items-center gap-1 text-danger"><XCircle className="h-3 w-3" /> {turn.response.errorCode}</span>
                    )}
                    {turn.response.status === "completed" && turn.response.verification && (
                      <span className="flex items-center gap-1 text-success"><CheckCircle2 className="h-3 w-3" /> Verification: {turn.response.verification}</span>
                    )}
                    <span>{formatCurrency(turn.response.cost)}</span>
                  </div>
                </div>
              )}
            </div>
          ))}
          {testMutation.isPending && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Thinking...</div>}
        </div>

        <div className="border-t border-border p-4">
          <Composer onSend={(msg) => testMutation.mutate(msg)} loading={testMutation.isPending} placeholder="Message the agent..." />
        </div>
      </div>

      <TracePanel response={lastResponse} />
    </div>
  )
}

function TraceIcon({ type }: { type: AgentTraceEvent["type"] }) {
  if (type === "tool_completed" || type === "verification" || type === "agent_response") return <CheckCircle2 className="h-3.5 w-3.5 text-success" />
  if (type === "human_action_created" || type === "transfer_initiated") return <Clock className="h-3.5 w-3.5 text-warning" />
  return <div className="h-1.5 w-1.5 rounded-full bg-primary" />
}

export function TracePanel({ response }: { response: AgentTestResponse | null }) {
  return (
    <div className="w-80 shrink-0 flex flex-col">
      <div className="border-b border-border px-4 py-4">
        <h3 className="text-sm font-semibold">Trace</h3>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {!response ? (
          <p className="text-xs text-muted-foreground">Send a message to see the execution trace.</p>
        ) : (
          <>
            <div className="space-y-2">
              {response.trace.map(event => (
                <div key={event.id} className="flex items-start gap-2 text-xs">
                  <TraceIcon type={event.type} />
                  <div>
                    <p>{event.label}</p>
                    {event.detail && <p className="text-muted-foreground">{event.detail}</p>}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-border pt-3 space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="capitalize">{response.status}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Cost</span><span>{formatCurrency(response.cost)}</span></div>
              {response.verification && <div className="flex justify-between"><span className="text-muted-foreground">Verification</span><span className="capitalize">{response.verification}</span></div>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
