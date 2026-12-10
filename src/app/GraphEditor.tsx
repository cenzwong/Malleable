import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Controls,
  EdgeChangeset,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  NodeChangeset,
} from "@xyflow/react";
import { addNode, connectPorts, disconnectPorts, removeNode, updateEditorLayout } from "../graph/authoring";
import type { ApplicationGraph } from "../graph/types";
import type { ComponentRegistry } from "../registry/registry";
import type { RuntimeSnapshot } from "../runtime/types";
import { ComponentNode, type ComponentFlowNode, type ComponentNodeData } from "./ComponentNode";
import { NodeLibrary } from "./NodeLibrary";
import { validateConnection } from "../graph/validation";

const nodeTypes = { component: ComponentNode };

interface GraphEditorProps {
  graph: ApplicationGraph;
  runtime: RuntimeSnapshot;
  registry: ComponentRegistry;
  selectedNodeId?: string;
  selectedEdgeId?: string;
  onSelectNode: (nodeId?: string) => void;
  onSelectEdge: (edgeId?: string) => void;
  onCommitGraph: (graph: ApplicationGraph) => void;
  onInputChange: (nodeId: string, value: number) => void;
  showLibrary?: boolean;
}

export function GraphEditor(props: GraphEditorProps) {
  return (
    <ReactFlowProvider>
      <GraphEditorCanvas {...props} />
    </ReactFlowProvider>
  );
}

function GraphEditorCanvas({
  graph,
  runtime,
  registry,
  selectedNodeId,
  selectedEdgeId,
  onSelectNode,
  onSelectEdge,
  onCommitGraph,
  onInputChange,
  showLibrary = true,
}: GraphEditorProps) {
  const flowElement = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const [connectionError, setConnectionError] = useState<string>();

  const graphNodes = useMemo<ComponentFlowNode[]>(() => graph.nodes.map((instance) => {
    const definition = registry.require(instance.componentType, instance.componentVersion);
    return {
      id: instance.id,
      selected: instance.id === selectedNodeId,
      type: "component",
      position: graph.editorLayout.positions[instance.id] ?? { x: 0, y: 0 },
      width: graph.editorLayout.sizes[instance.id]?.width,
      height: graph.editorLayout.sizes[instance.id]?.height,
      dragHandle: ".component-node-header",
      data: {
        instance,
        definition,
        runtime,
        onInputChange,
        onResize: (nodeId, size) => {
          const current = graph.editorLayout.sizes[nodeId];
          if (current?.width === size.width && current.height === size.height) return;
          onCommitGraph(updateEditorLayout(graph, nodeId, { size }));
        },
      } satisfies ComponentNodeData,
    };
  }), [graph, onCommitGraph, onInputChange, registry, runtime, selectedNodeId]);
  const [nodes, setNodes] = useState<ComponentFlowNode[]>(graphNodes);

  const graphEdges = useMemo<Edge[]>(() => graph.connections.map((connection) => ({
    id: connection.id,
    source: connection.source.nodeId,
    sourceHandle: connection.source.portId,
    target: connection.target.nodeId,
    targetHandle: connection.target.portId,
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed, color: "#145dff" },
    style: { stroke: "#145dff", strokeWidth: 2 },
    selected: connection.id === selectedEdgeId,
  })), [graph.connections, selectedEdgeId]);
  const [edges, setEdges] = useState<Edge[]>(graphEdges);

  useEffect(() => setNodes(graphNodes), [graphNodes]);
  useEffect(() => setEdges(graphEdges), [graphEdges]);
  const onNodesChange = useCallback((changes: NodeChangeset<ComponentFlowNode>) => {
    setNodes((current) => changes.applyTo(current));
    const removed = changes.toArray().filter((change) => change.type === "remove").map((change) => change.id);
    if (removed.length > 0) {
      const next = removed.reduce((current, id) => removeNode(current, id), graph);
      onCommitGraph(next);
      if (removed.includes(selectedNodeId ?? "")) onSelectNode(undefined);
    }
  }, [graph, onCommitGraph, onSelectNode, selectedNodeId]);

  const onEdgesChange = useCallback((changes: EdgeChangeset) => {
    setEdges((current) => changes.applyTo(current));
    const removed = changes.toArray().filter((change) => change.type === "remove").map((change) => change.id);
    if (removed.length > 0) {
      const next = removed.reduce((current, id) => disconnectPorts(current, id), graph);
      onCommitGraph(next);
      if (removed.includes(selectedEdgeId ?? "")) onSelectEdge(undefined);
    }
  }, [graph, onCommitGraph, onSelectEdge, selectedEdgeId]);

  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target || !connection.sourceHandle || !connection.targetHandle) {
      setConnectionError("Choose an output port and an input port.");
      return;
    }
    const candidate = {
      kind: "data" as const,
      source: { nodeId: connection.source, portId: connection.sourceHandle },
      target: { nodeId: connection.target, portId: connection.targetHandle },
    };
    const issue = validateConnection(graph, registry, candidate);
    if (issue) {
      setConnectionError(issue);
      return;
    }
    try {
      onCommitGraph(connectPorts(graph, registry, candidate));
      setConnectionError(undefined);
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "Connection could not be created.");
    }
  }, [graph, onCommitGraph, registry]);

  const isValidConnection = useCallback((connection: Connection | Edge) => {
    if (!connection.source || !connection.target || !connection.sourceHandle || !connection.targetHandle) return false;
    return !validateConnection(graph, registry, {
      kind: "data",
      source: { nodeId: connection.source, portId: connection.sourceHandle },
      target: { nodeId: connection.target, portId: connection.targetHandle },
    });
  }, [graph, registry]);

  const addComponent = useCallback((componentType: string) => {
    const bounds = flowElement.current?.getBoundingClientRect();
    const position = bounds
      ? screenToFlowPosition({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 })
      : { x: 120, y: 120 };
    try {
      const next = addNode(graph, registry, componentType, { position });
      const newId = next.nodes.at(-1)?.id;
      onCommitGraph(next);
      onSelectNode(newId);
      onSelectEdge(undefined);
      setConnectionError(undefined);
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "Component could not be added.");
    }
  }, [graph, onCommitGraph, onSelectEdge, onSelectNode, registry, screenToFlowPosition]);

  const nodeData = nodes.map((node) => ({ ...node, selected: node.id === selectedNodeId }));
  const edgeData = edges.map((edge) => ({ ...edge, selected: edge.id === selectedEdgeId }));

  return (
    <div className={showLibrary ? "editor-workspace" : "editor-workspace editor-workspace--without-library"}>
      {showLibrary && <NodeLibrary registry={registry} onAdd={addComponent} />}
      <div className="graph-canvas-wrap" ref={flowElement}>
        <ReactFlow
          key={graph.id}
          nodes={nodeData}
          edges={edgeData}
          nodeTypes={nodeTypes}
          className="light"
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onNodeDragStop={(_, node) => {
            onCommitGraph(updateEditorLayout(graph, node.id, { position: node.position }));
          }}
          onSelectionChange={({ nodes: selectedNodes, edges: selectedEdges }) => {
            onSelectNode(selectedNodes[0]?.id);
            onSelectEdge(selectedEdges[0]?.id);
          }}
          onPaneClick={() => { onSelectNode(undefined); onSelectEdge(undefined); }}
          connectionLineType={ConnectionLineType.SmoothStep}
          defaultEdgeOptions={{ type: "smoothstep", markerEnd: { type: MarkerType.ArrowClosed, color: "#145dff" } }}
          deleteKeyCode={["Backspace", "Delete"]}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.25}
          maxZoom={1.8}
          panOnScroll
          selectionOnDrag
          selectNodesOnDrag={false}
          proOptions={{ hideAttribution: true }}
          aria-label="Application graph editor"
        >
          <Background variant={BackgroundVariant.Dots} gap={13} size={1.1} color="#dce4ef" />
          <Controls showInteractive={false} position="bottom-right" />
        </ReactFlow>
        <div className="graph-status-bar" aria-live="polite">
          <span>{graph.nodes.length} components</span><span className="status-separator">·</span><span>{graph.connections.length} connections</span>
          {connectionError && <span className="graph-error-message" role="status">{connectionError}</span>}
        </div>
      </div>
    </div>
  );
}
