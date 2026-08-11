import * as React from "react"
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import { Workflow, Plus } from "lucide-react"
import { BaseNode } from "./base-node"
import { useBuilderStore } from "../../stores/useBuilderStore"
import { Button } from "@/components/ui/button"
import dagre from "dagre"

const nodeTypes = {
  trigger_manual: BaseNode,
  trigger_webhook: BaseNode,
  trigger_email: BaseNode,
  ai_llm: BaseNode,
  ai_classify: BaseNode,
  ai_extract: BaseNode,
  logic_condition: BaseNode,
  action_slack: BaseNode,
  action_http: BaseNode,
}

// Dagre Layout
const getLayoutedElements = (nodes: any[], edges: any[], direction = 'TB') => {
  const dagreGraph = new dagre.graphlib.Graph()
  dagreGraph.setDefaultEdgeLabel(() => ({}))
  
  const nodeWidth = 200
  const nodeHeight = 80

  dagreGraph.setGraph({ rankdir: direction })

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight })
  })

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target)
  })

  dagre.layout(dagreGraph)

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id)
    node.targetPosition = direction === 'LR' ? 'left' : 'top'
    node.sourcePosition = direction === 'LR' ? 'right' : 'bottom'

    node.position = {
      x: nodeWithPosition.x - nodeWidth / 2,
      y: nodeWithPosition.y - nodeHeight / 2,
    }
    return node
  })

  return { nodes, edges }
}

function CanvasCore({ readOnly }: { readOnly?: boolean }) {
  const { 
    nodes, edges, 
    onNodesChange, onEdgesChange, onConnect,
    setNodes, setEdges
  } = useBuilderStore()

  const { screenToFlowPosition } = useReactFlow()
  const wrapperRef = React.useRef<HTMLDivElement>(null)

  const onDragOver = React.useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
  }, [])

  const onDrop = React.useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      if (readOnly) return

      const type = event.dataTransfer.getData("application/reactflow")
      const label = event.dataTransfer.getData("application/reactflow-label")
      const category = event.dataTransfer.getData("application/reactflow-category")

      if (typeof type === "undefined" || !type) {
        return
      }

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })
      
      const newNode = {
        id: `node_${Date.now()}`,
        type,
        position,
        data: { label, category },
      }

      setNodes(nodes.concat(newNode))
    },
    [screenToFlowPosition, nodes, setNodes, readOnly]
  )

  // Expose auto layout function to window so toolbar can call it easily (mock implementation approach)
  React.useEffect(() => {
    ;(window as any).applyAutoLayout = () => {
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements([...nodes], [...edges])
      setNodes([...layoutedNodes])
      setEdges([...layoutedEdges])
    }
    return () => { delete (window as any).applyAutoLayout }
  }, [nodes, edges, setNodes, setEdges])

  const addTrigger = React.useCallback(() => {
    if (readOnly) return
    setNodes(nodes.concat({
      id: `node_${Date.now()}`,
      type: "trigger_manual",
      position: { x: 250, y: 120 },
      data: { label: "Manual Trigger", category: "Triggers" },
    }))
  }, [nodes, setNodes, readOnly])

  const isEmpty = nodes.length === 0

  return (
    <div className="relative flex-1 min-w-0 min-h-0 h-full w-full bg-ax-surface-1" ref={wrapperRef}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={readOnly ? undefined : onNodesChange}
        onEdgesChange={readOnly ? undefined : onEdgesChange}
        onConnect={readOnly ? undefined : onConnect}
        nodeTypes={nodeTypes}
        onDragOver={onDragOver}
        onDrop={onDrop}
        fitView
        proOptions={{ hideAttribution: true }}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={true}
      >
        <Background color="var(--ax-border)" gap={20} />
        <Controls
          className="!bg-ax-surface-1 !border !border-ax-border !shadow-md [&_button]:!bg-ax-surface-1 [&_button]:!border-ax-border [&_button]:!text-ax-text [&_button:hover]:!bg-ax-surface-hover [&_button]:!fill-ax-text"
        />
        {!isEmpty && (
          <MiniMap
            zoomable
            pannable
            nodeColor="var(--ax-orange-soft)"
            nodeStrokeColor="var(--ax-orange)"
            nodeBorderRadius={4}
            maskColor="var(--ax-shell)"
            style={{ width: 180, height: 110, backgroundColor: "var(--ax-surface-1)" }}
            className="!border !border-ax-border !rounded-lg !shadow-md overflow-hidden"
          />
        )}
      </ReactFlow>

      {isEmpty && !readOnly && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <Workflow className="h-8 w-8 text-ax-text-muted mb-3" />
          <p className="text-sm font-medium text-ax-text">Build your workflow</p>
          <p className="text-xs text-ax-text-muted mt-1 max-w-xs">
            Drag a node from the left or ask AlterX to generate one.
          </p>
          <Button variant="outline" size="sm" className="mt-4 pointer-events-auto" onClick={addTrigger}>
            <Plus className="mr-2 h-4 w-4" /> Add trigger
          </Button>
        </div>
      )}
    </div>
  )
}

export function WorkflowCanvas({ readOnly }: { readOnly?: boolean }) {
  return (
    <ReactFlowProvider>
      <CanvasCore readOnly={readOnly} />
    </ReactFlowProvider>
  )
}
