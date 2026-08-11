
import { useParams, Link } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"

import { Card } from "@/components/ui/card"
import { StatusBadge } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Loader2, ArrowLeft, Users, Activity, AlertTriangle, Shield, CheckCircle2 } from "lucide-react"

export function TenantDetail() {
  const { tenantId } = useParams<{ tenantId: string }>()
  const queryClient = useQueryClient()
  
  const { data: tenant, isLoading } = useQuery({
    queryKey: queryKeys.admin.tenants.detail(tenantId!),
    queryFn: () => api.admin.tenants.get(tenantId!),
    enabled: !!tenantId
  })

  const { data: notes, isLoading: notesLoading } = useQuery({
    queryKey: queryKeys.admin.tenants.notes(tenantId!),
    queryFn: () => api.admin.tenants.getNotes(tenantId!),
    enabled: !!tenantId
  })

  const suspendMutation = useMutation({
    mutationFn: () => api.admin.tenants.suspend(tenantId!, "Admin intervention"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenants.detail(tenantId!) })
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenants.notes(tenantId!) })
    }
  })

  const restoreMutation = useMutation({
    mutationFn: () => api.admin.tenants.restore(tenantId!, "Admin intervention"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenants.detail(tenantId!) })
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenants.notes(tenantId!) })
    }
  })

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-ax-text-muted animate-spin" />
      </div>
    )
  }

  if (!tenant) return <div className="p-8 text-ax-text-muted">Tenant not found</div>

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <Link to="/app/admin/tenants" className="inline-flex items-center text-sm text-ax-text-muted hover:text-ax-text-secondary transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Tenants
      </Link>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ax-text flex items-center gap-3">
            {tenant.name}
            <StatusBadge status={tenant.status} />
            {tenant.riskState && tenant.riskState !== "normal" && (
              <Badge className="bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <AlertTriangle className="w-3 h-3 mr-1" />
                Risk: {tenant.riskState}
              </Badge>
            )}
          </h1>
          <p className="text-ax-text-muted mt-1">ID: {tenant.id} • Slug: {tenant.slug}</p>
        </div>
        <div className="flex items-center gap-2">
          {tenant.status === "active" ? (
            <Button variant="danger" size="sm" onClick={() => suspendMutation.mutate()} disabled={suspendMutation.isPending}>
              {suspendMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Shield className="w-4 h-4 mr-2" />}
              Suspend Tenant
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={() => restoreMutation.mutate()} disabled={restoreMutation.isPending}>
              {restoreMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
              Restore Tenant
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-ax-surface-1 border-ax-border">
          <p className="text-sm text-ax-text-muted">Plan</p>
          <p className="text-lg font-medium text-ax-text-secondary capitalize mt-1">{tenant.plan}</p>
        </Card>
        <Card className="p-4 bg-ax-surface-1 border-ax-border">
          <p className="text-sm text-ax-text-muted flex items-center gap-1"><Users className="w-4 h-4" /> Members</p>
          <p className="text-lg font-medium text-ax-text-secondary mt-1">{tenant.memberCount}</p>
        </Card>
        <Card className="p-4 bg-ax-surface-1 border-ax-border">
          <p className="text-sm text-ax-text-muted flex items-center gap-1"><Activity className="w-4 h-4" /> 30d Runs</p>
          <p className="text-lg font-medium text-ax-text-secondary mt-1">{tenant.runCount30d.toLocaleString()}</p>
        </Card>
        <Card className="p-4 bg-ax-surface-1 border-ax-border">
          <p className="text-sm text-ax-text-muted">Current Spend</p>
          <p className="text-lg font-medium text-ax-text-secondary mt-1">${tenant.currentSpend?.toFixed(2) || "0.00"}</p>
        </Card>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-medium text-ax-text-secondary">Admin Notes</h3>
        {notesLoading ? (
          <div className="p-4 text-center text-ax-text-muted"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div>
        ) : notes?.length === 0 ? (
          <Card className="p-4 bg-ax-surface-1/50 border-ax-border border-dashed text-center text-ax-text-muted">
            No administrative notes.
          </Card>
        ) : (
          <div className="space-y-3">
            {notes?.map(note => (
              <Card key={note.id} className="p-4 bg-ax-surface-1 border-ax-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-sm text-ax-text-secondary">{note.author.name}</span>
                  <span className="text-xs text-ax-text-muted">{new Date(note.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-ax-text-secondary">{note.body}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
