import { useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { PageHeader } from "@/components/common/page-header"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { StatusBadge } from "@/components/common/status-badge"
import { Loader2 } from "lucide-react"
import { Link } from "react-router-dom"

export function UserList() {
  const { data: users, isLoading } = useQuery({
    queryKey: queryKeys.admin.users.list,
    queryFn: () => api.admin.users.list()
  })

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
      <PageHeader 
        title="Users"
        description="Manage individual platform users."
      />

      <div className="bg-ax-surface-1 border border-ax-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader className="bg-ax-bg/50">
            <TableRow className="border-ax-border">
              <TableHead className="text-ax-text-muted">Name / Email</TableHead>
              <TableHead className="text-ax-text-muted">Status</TableHead>
              <TableHead className="text-ax-text-muted">Tenants</TableHead>
              <TableHead className="text-ax-text-muted">MFA</TableHead>
              <TableHead className="text-ax-text-muted text-right">Risk</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-ax-text-muted">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : users?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-ax-text-muted">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              users?.map((u) => (
                <TableRow key={u.id} className="border-ax-border hover:bg-ax-surface-hover/50 cursor-pointer group">
                  <TableCell>
                    <Link to={`/app/admin/users/${u.id}`} className="block">
                      <div className="font-medium text-ax-text-secondary group-hover:text-primary transition-colors">
                        {u.name}
                      </div>
                      <div className="text-xs text-ax-text-muted">{u.email}</div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={u.status} />
                  </TableCell>
                  <TableCell>
                    <span className="text-ax-text-secondary">{u.tenantIds.length}</span>
                  </TableCell>
                  <TableCell>
                    <span className={u.mfaEnabled ? "text-emerald-400" : "text-amber-400"}>
                      {u.mfaEnabled ? "Enabled" : "Disabled"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <StatusBadge status={u.riskState || "normal"} />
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
