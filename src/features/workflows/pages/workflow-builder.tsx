import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation } from "@tanstack/react-query"
import { Save, Play, RefreshCw, LayoutTemplate, PanelRight, ChevronLeft, LayoutGrid } from "lucide-react"
import { api } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { WorkflowCanvas } from "../components/builder/canvas"
import { NodePalette } from "../components/builder/node-palette"
import { Inspector } from "../components/builder/inspector"
import { ValidationPanel } from "../components/builder/validation-panel"
import { useBuilderStore } from "../stores/useBuilderStore"

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = React.useState(false)
  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < breakpoint)
    check()
    window.addEventListener("resize", check)
    return () => window.removeEventListener("resize", check)
  }, [breakpoint])
  return isMobile
}

export function WorkflowBuilder() {
  const { workflowId } = useParams()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [paletteOpen, setPaletteOpen] = React.useState(false)

  const { setWorkflowId, setNodes, setEdges, isDirty, setDirty, inspectorOpen, setInspectorOpen, selectedNodeId } = useBuilderStore()

  React.useEffect(() => {
    if (workflowId) setWorkflowId(workflowId)
  }, [workflowId, setWorkflowId])

  const { data: workflow, isLoading } = useQuery({
    queryKey: queryKeys.workflows.detail(workflowId!),
    queryFn: () => api.getWorkflow(workflowId!),
    enabled: !!workflowId,
  })

  // Mock initial setup for canvas
  React.useEffect(() => {
    if (workflow && !isDirty) {
      // Setup some mock nodes based on scenario
      const mockNodes = [
        { id: "1", type: "trigger_webhook", position: { x: 250, y: 50 }, data: { label: "Incoming Webhook", category: "Triggers" } },
        { id: "2", type: "ai_extract", position: { x: 250, y: 200 }, data: { label: "Extract Lead Info", category: "AI" } },
        { id: "3", type: "action_slack", position: { x: 250, y: 350 }, data: { label: "Slack Notification", category: "Actions" } }
      ]
      const mockEdges = [
        { id: "e1-2", source: "1", target: "2" },
        { id: "e2-3", source: "2", target: "3" }
      ]
      setNodes(mockNodes)
      setEdges(mockEdges)
      setDirty(false)
    }
  }, [workflow, setNodes, setEdges, setDirty])

  const saveMutation = useMutation({
    mutationFn: () => api.saveWorkflowGraph(workflowId!, { nodes: [], edges: [] }),
    onSuccess: () => {
      setDirty(false)
      toast.success("Workflow saved")
    }
  })

  const handleAutoLayout = () => {
    if ((window as any).applyAutoLayout) {
      (window as any).applyAutoLayout()
    }
  }

  // On mobile, opening the inspector opens a drawer instead of docking a panel.
  const inspectorDrawerOpen = isMobile && inspectorOpen && !!selectedNodeId

  if (isLoading) return null

  return (
    <div className="flex h-screen flex-col bg-ax-bg overflow-hidden">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-ax-border bg-ax-bg px-3 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
          <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate(`/app/workflows/${workflowId}`)}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate">{workflow?.name || "Workflow Builder"}</h1>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{isDirty ? "Unsaved changes" : "Saved"}</span>
              <span className="text-xs text-muted-foreground hidden sm:inline">•</span>
              <span className="text-xs text-muted-foreground capitalize hidden sm:inline">{workflow?.status}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-2">
          {isMobile && (
            <Button variant="ghost" size="icon" onClick={() => setPaletteOpen(true)} title="Nodes">
              <LayoutGrid className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="md:hidden" onClick={handleAutoLayout} title="Auto layout">
            <LayoutTemplate className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="hidden md:inline-flex" onClick={handleAutoLayout}>
            <LayoutTemplate className="mr-2 h-4 w-4" />
            Auto layout
          </Button>
          {!isMobile && (
            <>
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setInspectorOpen(!inspectorOpen)} title="Inspector">
                <PanelRight className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className={cn("hidden md:inline-flex", inspectorOpen && "bg-ax-surface-hover")} onClick={() => setInspectorOpen(!inspectorOpen)}>
                <PanelRight className="mr-2 h-4 w-4" />
                Inspector
              </Button>
            </>
          )}
          <div className="h-4 w-px bg-ax-border mx-1 sm:mx-2" />
          <Button variant="outline" size="sm" onClick={() => saveMutation.mutate()} disabled={!isDirty || saveMutation.isPending}>
            {saveMutation.isPending ? <RefreshCw className="mr-0 sm:mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-0 sm:mr-2 h-4 w-4" />}
            <span className="hidden sm:inline">Save</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate(`/app/workflows/${workflowId}/simulation`)}>
            <Play className="mr-0 sm:mr-2 h-4 w-4" />
            <span className="hidden sm:inline">Simulate</span>
          </Button>
        </div>
      </header>

      {/* Main Builder Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {!isMobile && <NodePalette />}

        <div className="relative flex-1 min-w-0 min-h-0 flex">
          <WorkflowCanvas />
          <ValidationPanel />
        </div>

        {!isMobile && inspectorOpen && <Inspector />}
      </div>

      {/* Mobile: node palette drawer */}
      {isMobile && (
        <Drawer open={paletteOpen} onOpenChange={setPaletteOpen}>
          <DrawerContent side="left" className="p-0 flex flex-col">
            <DrawerTitle className="sr-only">Nodes</DrawerTitle>
            <NodePalette variant="drawer" />
          </DrawerContent>
        </Drawer>
      )}

      {/* Mobile: inspector drawer */}
      {isMobile && (
        <Drawer open={inspectorDrawerOpen} onOpenChange={(open) => setInspectorOpen(open)}>
          <DrawerContent side="right" className="p-0 flex flex-col">
            <DrawerTitle className="sr-only">Node inspector</DrawerTitle>
            <Inspector variant="drawer" />
          </DrawerContent>
        </Drawer>
      )}
    </div>
  )
}
