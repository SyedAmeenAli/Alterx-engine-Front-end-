import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation } from "@tanstack/react-query"
import { ArrowLeft, PhoneCall, PhoneOff, Loader2, CheckCircle2, ArrowRightLeft } from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { Composer } from "@/components/conversation/Composer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LoadingState } from "@/components/feedback/loading-state"
import { formatCurrency } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import type { TranscriptTurn, AgentTraceEvent } from "@/api/types"

type CallState = "connecting" | "connected" | "thinking" | "transferred" | "completed" | "failed"

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60).toString().padStart(2, "0")
  const s = (sec % 60).toString().padStart(2, "0")
  return `${m}:${s}`
}

export function VoiceTest() {
  const { agentId } = useParams()
  const navigate = useNavigate()
  const [callState, setCallState] = React.useState<CallState>("connecting")
  const [elapsed, setElapsed] = React.useState(0)
  const [transcript, setTranscript] = React.useState<TranscriptTurn[]>([])
  const [trace, setTrace] = React.useState<AgentTraceEvent[]>([])
  const [turnIndex, setTurnIndex] = React.useState(0)
  const [totalCost, setTotalCost] = React.useState(0)

  const { data: agent, isLoading } = useQuery({ queryKey: queryKeys.agents.detail(agentId!), queryFn: () => api.agents.get(agentId!), enabled: !!agentId })

  React.useEffect(() => {
    if (!agent) return
    const timer = setTimeout(() => {
      setCallState("connected")
      setTranscript([{ id: "greet", speaker: "agent", text: agent.voiceConfig?.greeting || "Hello, how can I help?", timestamp: new Date().toISOString() }])
    }, 900)
    return () => clearTimeout(timer)
  }, [agent])

  React.useEffect(() => {
    if (callState !== "connected" && callState !== "thinking") return
    const interval = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => clearInterval(interval)
  }, [callState])

  const testMutation = useMutation({
    mutationFn: (message: string) => api.voiceAgents.test(agentId!, { message, turnIndex }),
    onMutate: () => setCallState("thinking"),
    onSuccess: (result) => {
      setTranscript(prev => [...prev, ...result.transcript])
      setTrace(prev => [...prev, ...result.trace])
      setTotalCost(c => c + result.cost)
      setTurnIndex(i => i + 1)
      if (result.status === "transferred") setCallState("transferred")
      else if (result.status === "failed") setCallState("failed")
      else setCallState("connected")
    },
  })

  const endTest = () => setCallState("completed")

  if (isLoading || !agent) return <LoadingState fullScreen />

  const inputDisabled = callState === "connecting" || callState === "thinking" || callState === "transferred" || callState === "completed" || callState === "failed"

  return (
    <div className="flex h-[calc(100vh-4rem)] -m-6">
      <div className="flex flex-1 flex-col border-r border-border">
        <div className="border-b border-border px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(`/app/agents/${agentId}`)}><ArrowLeft className="h-4 w-4" /></Button>
            <div>
              <h1 className="text-lg font-semibold">Voice test: {agent.name}</h1>
              <p className="text-xs text-muted-foreground">Browser simulation — no microphone, no real call.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={callState === "connected" ? "success" : callState === "failed" ? "danger" : callState === "transferred" ? "warning" : "outline"} className="gap-1 capitalize">
              {callState === "connecting" && <Loader2 className="h-3 w-3 animate-spin" />}
              {(callState === "connected" || callState === "thinking") && <PhoneCall className="h-3 w-3" />}
              {callState === "transferred" && <ArrowRightLeft className="h-3 w-3" />}
              {callState}
            </Badge>
            <span className="text-sm font-mono text-muted-foreground">{formatDuration(elapsed)}</span>
            {callState !== "completed" && (
              <Button variant="outline" size="sm" onClick={endTest}><PhoneOff className="mr-2 h-4 w-4" /> End test</Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {transcript.map(t => (
            <div key={t.id} className={cn(
              "max-w-lg rounded-xl px-4 py-2 text-sm",
              t.speaker === "caller" ? "ml-auto bg-primary/10" : t.speaker === "agent" ? "bg-surface-raised border border-border" : "mx-auto bg-muted text-muted-foreground text-xs italic text-center"
            )}>
              {t.speaker !== "system" && <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">{t.speaker}</p>}
              <p>{t.text}</p>
            </div>
          ))}
          {callState === "thinking" && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Agent thinking...</div>}
          {callState === "completed" && <div className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> Test call ended. Total cost {formatCurrency(totalCost)}.</div>}
        </div>

        <div className="border-t border-border p-4">
          <Composer
            onSend={(msg) => testMutation.mutate(msg)}
            disabled={inputDisabled}
            loading={testMutation.isPending}
            placeholder={callState === "connecting" ? "Connecting..." : "Type caller message..."}
          />
        </div>
      </div>

      <div className="w-80 shrink-0 flex flex-col">
        <div className="border-b border-border px-4 py-4"><h3 className="text-sm font-semibold">Live trace</h3></div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {trace.length === 0 ? (
            <p className="text-xs text-muted-foreground">Trace events will appear as the call progresses.</p>
          ) : trace.map(event => (
            <div key={event.id} className="flex items-start gap-2 text-xs">
              <div className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
              <div><p>{event.label}</p>{event.detail && <p className="text-muted-foreground">{event.detail}</p>}</div>
            </div>
          ))}
          <div className="border-t border-border pt-3 text-xs flex justify-between">
            <span className="text-muted-foreground">Cost so far</span><span>{formatCurrency(totalCost)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
