import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, ToggleLeft, ToggleRight } from "lucide-react"

export function FeatureFlagsPage() {
  const queryClient = useQueryClient()
  
  const { data: flags, isLoading } = useQuery({
    queryKey: queryKeys.admin.featureFlags.list,
    queryFn: () => api.admin.featureFlags.list()
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string, enabled: boolean }) => api.admin.featureFlags.update(id, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.featureFlags.list })
  })

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
      <PageHeader 
        title="Feature Flags"
        description="Manage rollout of beta features and killswitches."
      />

      <div className="bg-ax-surface-1 border border-ax-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader className="bg-ax-bg/50">
            <TableRow className="border-ax-border">
              <TableHead className="text-ax-text-muted">Feature</TableHead>
              <TableHead className="text-ax-text-muted">Key</TableHead>
              <TableHead className="text-ax-text-muted">Scope</TableHead>
              <TableHead className="text-ax-text-muted">Status</TableHead>
              <TableHead className="text-ax-text-muted text-right">Toggle</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-ax-text-muted">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : flags?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-ax-text-muted">
                  No feature flags found.
                </TableCell>
              </TableRow>
            ) : (
              flags?.map((f) => (
                <TableRow key={f.id} className="border-ax-border">
                  <TableCell>
                    <div className="font-medium text-ax-text-secondary">{f.name}</div>
                    <div className="text-xs text-ax-text-muted">{f.description}</div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-sm text-ax-text-muted">{f.key}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-ax-surface-hover text-ax-text-secondary border-ax-border-strong capitalize">
                      {f.scope}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={
                      f.enabled ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                      "bg-ax-surface-hover text-ax-text-muted border-ax-border-strong"
                    }>
                      {f.enabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => toggleMutation.mutate({ id: f.id, enabled: !f.enabled })}
                      className={f.enabled ? "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10" : "text-ax-text-muted hover:text-ax-text-secondary hover:bg-ax-surface-hover"}
                    >
                      {f.enabled ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
