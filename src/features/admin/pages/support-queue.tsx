import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, Check, X, ShieldAlert } from "lucide-react"

export function SupportQueue() {
  const queryClient = useQueryClient()
  
  const { data: requests, isLoading } = useQuery({
    queryKey: queryKeys.admin.support.requests,
    queryFn: () => api.admin.support.list()
  })

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.admin.support.approve(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.support.requests })
    }
  })

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
      <PageHeader 
        title="Support Access Queue"
        description="Manage temporary impersonation and data access requests."
      />

      <div className="bg-amber-500/10 border border-amber-500/20 text-amber-500 p-4 rounded-md flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-medium">Impersonation Warning</h4>
          <p className="text-sm mt-1">
            Approving these requests grants the specified agent access to customer tenant data.
            All actions taken during the session will be heavily audited and visibly flagged as "Support Action" to the customer.
          </p>
        </div>
      </div>

      <div className="bg-ax-surface-1 border border-ax-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader className="bg-ax-bg/50">
            <TableRow className="border-ax-border">
              <TableHead className="text-ax-text-muted">Agent</TableHead>
              <TableHead className="text-ax-text-muted">Tenant</TableHead>
              <TableHead className="text-ax-text-muted">Reason</TableHead>
              <TableHead className="text-ax-text-muted">Scope</TableHead>
              <TableHead className="text-ax-text-muted">Status</TableHead>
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
            ) : requests?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-ax-text-muted">
                  No support requests.
                </TableCell>
              </TableRow>
            ) : (
              requests?.map((req) => (
                <TableRow key={req.id} className="border-ax-border">
                  <TableCell>
                    <div className="font-medium text-ax-text-secondary">{req.requestedBy.name}</div>
                    <div className="text-xs text-ax-text-muted">{new Date(req.requestedAt).toLocaleDateString()}</div>
                  </TableCell>
                  <TableCell>
                    <span className="text-ax-text-secondary font-mono text-sm">{req.tenantId}</span>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate text-ax-text-secondary" title={req.reason}>
                    {req.reason}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {req.scope?.map(s => (
                        <Badge key={s} variant="outline" className="text-[10px] whitespace-nowrap bg-ax-surface-hover/50">{s}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={
                      req.status === "approved" ? "text-emerald-400 border-emerald-400/20" :
                      req.status === "pending" ? "text-amber-400 border-amber-400/20" :
                      "text-ax-text-muted border-ax-border-strong"
                    }>
                      {req.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {req.status === "pending" && (
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-400/10" onClick={() => approveMutation.mutate(req.id)}>
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-red-400/10">
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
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
