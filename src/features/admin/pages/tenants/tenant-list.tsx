import { useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { StatusBadge } from "@/components/common/status-badge"
import { Loader2 } from "lucide-react"
import { Link } from "react-router-dom"

export function TenantList() {
  const { data: tenants, isLoading } = useQuery({
    queryKey: queryKeys.admin.tenants.list,
    queryFn: () => api.admin.tenants.list()
  })

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
      <PageHeader 
        title="Tenants"
        description="Manage workspace tenants across the platform."
      />

      <div className="bg-ax-surface-1 border border-ax-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader className="bg-ax-bg/50">
            <TableRow className="border-ax-border">
              <TableHead className="text-ax-text-muted">Name</TableHead>
              <TableHead className="text-ax-text-muted">Status</TableHead>
              <TableHead className="text-ax-text-muted">Plan</TableHead>
              <TableHead className="text-ax-text-muted text-right">Members</TableHead>
              <TableHead className="text-ax-text-muted text-right">30d Runs</TableHead>
              <TableHead className="text-ax-text-muted text-right">Risk</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-ax-text-muted">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : tenants?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-ax-text-muted">
                  No tenants found.
                </TableCell>
              </TableRow>
            ) : (
              tenants?.map((t) => (
                <TableRow key={t.id} className="border-ax-border hover:bg-ax-surface-hover/50 cursor-pointer group">
                  <TableCell>
                    <Link to={`/app/admin/tenants/${t.id}`} className="block">
                      <div className="font-medium text-ax-text-secondary group-hover:text-primary transition-colors">
                        {t.name}
                      </div>
                      <div className="text-xs text-ax-text-muted">{t.slug}</div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                  </TableCell>
                  <TableCell>
                    <span className="capitalize text-ax-text-secondary">{t.plan}</span>
                  </TableCell>
                  <TableCell className="text-right text-ax-text-secondary">{t.memberCount}</TableCell>
                  <TableCell className="text-right text-ax-text-secondary">{t.runCount30d.toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <StatusBadge status={t.riskState || "normal"} />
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
