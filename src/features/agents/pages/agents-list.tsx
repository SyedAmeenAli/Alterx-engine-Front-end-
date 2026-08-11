import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/common/status-badge"
import { LoadingState } from "@/components/feedback/loading-state"
import { EmptyState } from "@/components/feedback/empty-state"
import { ErrorState } from "@/components/feedback/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Bot, Phone, Search, MoreHorizontal, FlaskConical, Copy, Pause, Play, Archive, Share2 } from "lucide-react"
import { RequirePermission } from "@/features/permissions/components/require-permission"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const TABS = [
  { value: "all", label: "All" },
  { value: "general", label: "General" },
  { value: "voice", label: "Voice" },
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
]

export function AgentsList() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState("all")
  const [search, setSearch] = useState("")

  const isTypeTab = tab === "general" || tab === "voice"
  const isStatusTab = tab === "active" || tab === "draft" || tab === "archived"

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.agents.list({ tab, search }),
    queryFn: () => api.agents.list({
      type: isTypeTab ? tab : undefined,
      status: isStatusTab ? tab : undefined,
      q: search || undefined,
    }),
  })

  const lifecycle = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "activate" | "pause" | "archive" | "duplicate" }) => {
      if (action === "activate") return api.agents.activate(id)
      if (action === "pause") return api.agents.pause(id)
      if (action === "archive") return api.agents.archive(id)
      return api.agents.duplicate(id)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.agents.list({ tab, search }) }),
    onError: (err: any) => alert(err?.message === "AGENT_NOT_READY" ? "Agent isn't ready to activate. Check readiness on the Overview tab." : "Action failed."),
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Agents" description="Build reusable AI workers with knowledge, tools, workflows, and channels." />
        <LoadingState fullScreen />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Agents" description="Build reusable AI workers with knowledge, tools, workflows, and channels." />
        <ErrorState description="Failed to load agents." retryAction={<Button onClick={() => refetch()} variant="outline">Retry</Button>} />
      </div>
    )
  }

  const primaryAction = (
    <RequirePermission permission="agent.create">
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => navigate("/app/agents/new?type=voice")}>
          <Phone className="mr-2 h-4 w-4" /> Create voice agent
        </Button>
        <Button onClick={() => navigate("/app/agents/new")}>
          <Bot className="mr-2 h-4 w-4" /> Create agent
        </Button>
      </div>
    </RequirePermission>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Agents" description="Build reusable AI workers with knowledge, tools, workflows, and channels." primaryAction={primaryAction} />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {TABS.map(t => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search agents..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {(!data || data.length === 0) ? (
        <EmptyState
          icon={Bot}
          title="No agents yet."
          description="Create an agent that can reason, use tools, access knowledge, and complete work for you."
          primaryAction={
            <RequirePermission permission="agent.create">
              <Button onClick={() => navigate("/app/agents/new")}>Create agent</Button>
            </RequirePermission>
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Knowledge / Tools</TableHead>
                <TableHead className="text-right">Updated</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map(agent => (
                <TableRow key={agent.id} className="ax-row-hover transition-all">
                  <TableCell>
                    <div className="font-medium cursor-pointer hover:underline text-primary" onClick={() => navigate(`/app/agents/${agent.id}`)}>{agent.name}</div>
                    {agent.description && <div className="text-xs text-muted-foreground mt-1 max-w-sm truncate">{agent.description}</div>}
                    {agent.type === "voice" && agent.voiceConfig?.channelId && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {agent.voiceConfig.language} · vc_01 line
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="gap-1 capitalize">
                      {agent.type === "voice" ? <Phone className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                      {agent.type}
                    </Badge>
                  </TableCell>
                  <TableCell><StatusBadge status={agent.status} /></TableCell>
                  <TableCell className="text-sm">{agent.modelConfig.model}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {agent.knowledgeSourceIds.length} knowledge · {agent.toolIds.length} tools
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{new Date(agent.updatedAt).toLocaleString()}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/app/agents/${agent.id}`)}>Open</DropdownMenuItem>
                        <RequirePermission permission="agent.run">
                          <DropdownMenuItem onClick={() => navigate(`/app/agents/${agent.id}/test`)}>
                            <FlaskConical className="mr-2 h-4 w-4" /> Test
                          </DropdownMenuItem>
                        </RequirePermission>
                        <RequirePermission permission="agent.create">
                          <DropdownMenuItem onClick={() => lifecycle.mutate({ id: agent.id, action: "duplicate" })}>
                            <Copy className="mr-2 h-4 w-4" /> Duplicate
                          </DropdownMenuItem>
                        </RequirePermission>
                        <RequirePermission permission="agent.activate">
                          {agent.status === "active" ? (
                            <DropdownMenuItem onClick={() => lifecycle.mutate({ id: agent.id, action: "pause" })}>
                              <Pause className="mr-2 h-4 w-4" /> Pause
                            </DropdownMenuItem>
                          ) : agent.status !== "archived" ? (
                            <DropdownMenuItem onClick={() => lifecycle.mutate({ id: agent.id, action: "activate" })}>
                              <Play className="mr-2 h-4 w-4" /> Activate
                            </DropdownMenuItem>
                          ) : null}
                        </RequirePermission>
                        <RequirePermission permission="agent.delete">
                          {agent.status !== "archived" && (
                            <DropdownMenuItem onClick={() => lifecycle.mutate({ id: agent.id, action: "archive" })}>
                              <Archive className="mr-2 h-4 w-4" /> Archive
                            </DropdownMenuItem>
                          )}
                        </RequirePermission>
                        <RequirePermission permission="agent.publish">
                          <DropdownMenuItem onClick={() => navigate(`/app/seller/listings/new?agentId=${agent.id}`)}>
                            <Share2 className="mr-2 h-4 w-4" /> Publish as template
                          </DropdownMenuItem>
                        </RequirePermission>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
