import * as React from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useMutation } from "@tanstack/react-query"
import { Sparkles, Loader2, Bot, Phone, AlertTriangle } from "lucide-react"
import { Composer } from "@/components/conversation/Composer"
import { SuggestionCard } from "@/components/conversation/SuggestionCard"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { api } from "@/api/client"
import type { AgentProposal, AgentType } from "@/api/types"

const GENERAL_SUGGESTIONS = [
  "Handle inbound customer support",
  "Research prospects and prepare sales briefs",
  "Review invoices and flag risk",
  "Monitor production incidents",
  "Answer questions using our internal documentation",
]

const VOICE_SUGGESTIONS = [
  "Inbound customer support",
  "Appointment scheduling",
  "Lead qualification calls",
  "Order status",
  "Receptionist",
  "Incident escalation hotline",
]

export function AgentCreate() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const type: AgentType = searchParams.get("type") === "voice" ? "voice" : "general"

  const [goal, setGoal] = React.useState<string | null>(null)
  const [proposal, setProposal] = React.useState<AgentProposal | null>(null)

  const compileMutation = useMutation({
    mutationFn: (g: string) => api.agentBuilder.compile({ goal: g }),
    onSuccess: (data) => setProposal(data),
  })

  const createMutation = useMutation({
    mutationFn: () => {
      if (!proposal) throw new Error("No proposal")
      return api.agents.create({
        name: proposal.name,
        type,
        instructions: proposal.instructions,
        modelConfig: proposal.model,
        toolIds: proposal.suggestedToolIds,
        workflowIds: proposal.suggestedWorkflowIds,
        knowledgeSourceIds: proposal.suggestedKnowledgeSourceIds,
        escalationConfig: proposal.suggestedEscalation,
        voiceConfig: type === "voice" ? {
          voice: "Aria", language: "English", inboundEnabled: true, outboundEnabled: false,
          greeting: "Hi, thanks for calling. How can I help?",
        } : undefined,
      })
    },
    onSuccess: (agent) => navigate(`/app/agents/${agent.id}`),
  })

  const handleSend = (text: string) => {
    setGoal(text)
    setProposal(null)
    compileMutation.mutate(text)
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-surface">
      <div className="border-b border-border bg-surface px-6 py-4">
        <h1 className="text-xl font-semibold flex items-center gap-2">
          {type === "voice" ? <Phone className="h-5 w-5 text-primary" /> : <Bot className="h-5 w-5 text-primary" />}
          {type === "voice" ? "Create Voice Agent" : "Create Agent"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {type === "voice" ? "What should this voice agent handle?" : "What should this agent do?"}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {!goal ? (
            <div className="flex h-full flex-col items-center justify-center pt-16">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Sparkles className="h-8 w-8" />
              </div>
              <h2 className="mb-8 text-2xl font-semibold text-center">
                {type === "voice" ? "What should this voice agent handle?" : "What should this agent do?"}
              </h2>
              <div className="grid w-full grid-cols-2 gap-4">
                {(type === "voice" ? VOICE_SUGGESTIONS : GENERAL_SUGGESTIONS).map((s, i) => (
                  <SuggestionCard key={i} title={s} onClick={() => handleSend(s)} />
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-surface-raised p-4 text-sm">{goal}</div>

              {compileMutation.isPending && (
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  Compiling agent proposal...
                </div>
              )}

              {proposal && (
                <div className="rounded-xl border border-border bg-surface p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">Suggested name</p>
                      <h3 className="text-lg font-semibold">{proposal.name}</h3>
                    </div>
                    <Badge variant="outline">{proposal.model.provider} / {proposal.model.model}</Badge>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Instructions</p>
                    <pre className="whitespace-pre-wrap text-sm bg-surface-hover rounded-lg p-3">{proposal.instructions}</pre>
                  </div>

                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Tools</p>
                      <p>{proposal.suggestedToolIds.length} suggested</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Workflows</p>
                      <p>{proposal.suggestedWorkflowIds.length} linked</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Knowledge</p>
                      <p>{proposal.suggestedKnowledgeSourceIds.length} sources</p>
                    </div>
                  </div>

                  {proposal.warnings.length > 0 && (
                    <div className="rounded-lg bg-warning/10 text-warning-foreground p-3 text-sm space-y-1">
                      {proposal.warnings.map((w, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                          <span>{w}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2 border-t border-border">
                    <Button variant="ghost" onClick={() => { setGoal(null); setProposal(null) }}>Start over</Button>
                    <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
                      {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Create draft agent
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!proposal && (
        <div className="border-t border-border bg-surface p-4">
          <div className="mx-auto max-w-3xl">
            <Composer
              onSend={handleSend}
              loading={compileMutation.isPending}
              placeholder={type === "voice" ? "Describe what this voice agent should handle..." : "Describe what this agent should do..."}
            />
          </div>
        </div>
      )}
    </div>
  )
}
