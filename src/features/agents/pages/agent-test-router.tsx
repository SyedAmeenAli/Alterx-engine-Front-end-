import { useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { LoadingState } from "@/components/feedback/loading-state"
import { AgentTest } from "./agent-test"
import { VoiceTest } from "./voice-test"

// Chooses the right test surface based on agent type — a Voice Agent uses the
// call simulator, a general Agent uses the chat playground. Keeps a single
// /app/agents/:agentId/test route rather than forking the URL space.
export function AgentTestRouter() {
  const { agentId } = useParams()
  const { data: agent, isLoading } = useQuery({ queryKey: queryKeys.agents.detail(agentId!), queryFn: () => api.agents.get(agentId!), enabled: !!agentId })

  if (isLoading || !agent) return <LoadingState fullScreen />
  return agent.type === "voice" ? <VoiceTest /> : <AgentTest />
}
