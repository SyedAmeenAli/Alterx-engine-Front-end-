import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ArrowLeft, RotateCcw } from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LoadingState } from "@/components/feedback/loading-state"
import { RequirePermission } from "@/features/permissions/components/require-permission"

export function AgentVersions() {
  const { agentId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: agent } = useQuery({ queryKey: queryKeys.agents.detail(agentId!), queryFn: () => api.agents.get(agentId!), enabled: !!agentId })
  const { data: versions, isLoading } = useQuery({ queryKey: queryKeys.agents.versions(agentId!), queryFn: () => api.agents.versions.list(agentId!), enabled: !!agentId })

  const rollbackMutation = useMutation({
    mutationFn: (version: number) => api.agents.rollback(agentId!, version),
    onSuccess: () => {
      toast.success("Rolled back — a new version was created from the selected snapshot.")
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.versions(agentId!) })
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.detail(agentId!) })
    },
  })

  if (isLoading || !agent) return <LoadingState fullScreen />

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/app/agents/${agentId}`)}><ArrowLeft className="h-4 w-4" /></Button>
        <PageHeader title={`${agent.name} — Versions`} description="History is preserved. Rollback creates a new version from the selected snapshot." />
      </div>

      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Summary</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Created by</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions?.map(v => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">v{v.version}</TableCell>
                <TableCell><Badge variant={v.status === "published" ? "success" : v.status === "draft" ? "neutral" : "outline"} className="capitalize">{v.status}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">{v.summary}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(v.createdAt).toLocaleString()}</TableCell>
                <TableCell className="text-sm">{v.createdBy.name}</TableCell>
                <TableCell>
                  {v.status !== "published" && (
                    <RequirePermission permission="agent.update">
                      <Button variant="outline" size="sm" onClick={() => rollbackMutation.mutate(v.version)} disabled={rollbackMutation.isPending}>
                        <RotateCcw className="mr-2 h-3.5 w-3.5" /> Rollback
                      </Button>
                    </RequirePermission>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
