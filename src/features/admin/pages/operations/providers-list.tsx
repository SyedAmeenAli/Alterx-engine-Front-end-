import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, Power, PowerOff, ShieldAlert } from "lucide-react"

export function ProvidersList() {
  const queryClient = useQueryClient()

  const { data: providers, isLoading } = useQuery({
    queryKey: queryKeys.admin.providers.list,
    queryFn: () => api.admin.providers.list()
  })

  const enableMutation = useMutation({
    mutationFn: (id: string) => api.admin.providers.enable(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.providers.list })
  })

  const disableMutation = useMutation({
    mutationFn: (id: string) => api.admin.providers.disable(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.providers.list })
  })

  const markMaintenanceMutation = useMutation({
    mutationFn: (id: string) => api.admin.providers.markMaintenance(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.providers.list })
  })

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
      <PageHeader 
        title="Infrastructure Providers"
        description="Monitor and manage model, compute, and storage providers."
      />

      <div className="bg-ax-surface-1 border border-ax-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader className="bg-ax-bg/50">
            <TableRow className="border-ax-border">
              <TableHead className="text-ax-text-muted">Provider</TableHead>
              <TableHead className="text-ax-text-muted">Type</TableHead>
              <TableHead className="text-ax-text-muted">Status</TableHead>
              <TableHead className="text-ax-text-muted">Latency</TableHead>
              <TableHead className="text-ax-text-muted">Error Rate</TableHead>
              <TableHead className="text-ax-text-muted text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-ax-text-muted">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : providers?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-ax-text-muted">
                  No providers found.
                </TableCell>
              </TableRow>
            ) : (
              providers?.map((p) => (
                <TableRow key={p.id} className={`border-ax-border ${!p.enabled ? 'opacity-60' : ''}`}>
                  <TableCell>
                    <div className="font-medium text-ax-text-secondary">{p.name}</div>
                    <div className="text-xs text-ax-text-muted">{p.region}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize text-ax-text-secondary border-ax-border-strong bg-ax-surface-hover/50">
                      {p.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={
                      p.status === "healthy" ? "text-emerald-400 border-emerald-400/20" :
                      p.status === "degraded" ? "text-amber-400 border-amber-400/20" :
                      p.status === "outage" ? "text-red-400 border-red-400/20" :
                      "text-ax-text-muted border-ax-border-strong"
                    }>
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className={`text-sm ${p.latencyMs && p.latencyMs > 1000 ? 'text-amber-400' : 'text-ax-text-secondary'}`}>
                      {p.latencyMs}ms
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={`text-sm ${p.errorRate && p.errorRate > 1 ? 'text-red-400' : 'text-ax-text-secondary'}`}>
                      {p.errorRate}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {p.status !== "maintenance" && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          title="Mark for Maintenance"
                          onClick={() => markMaintenanceMutation.mutate(p.id)}
                          className="h-8 w-8 text-amber-400 hover:bg-amber-400/10 hover:text-amber-300"
                        >
                          <ShieldAlert className="w-4 h-4" />
                        </Button>
                      )}
                      {p.enabled ? (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          title="Disable Provider"
                          onClick={() => disableMutation.mutate(p.id)}
                          className="h-8 w-8 text-ax-text-muted hover:bg-red-500/10 hover:text-red-400"
                        >
                          <PowerOff className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          title="Enable Provider"
                          onClick={() => enableMutation.mutate(p.id)}
                          className="h-8 w-8 text-ax-text-muted hover:bg-emerald-500/10 hover:text-emerald-400"
                        >
                          <Power className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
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
