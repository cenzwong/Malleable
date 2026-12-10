import type { ApplicationGraph, ComponentConnection, ComponentInstance, GraphPoint, GraphSize, PresentationHints } from "./types";
import { assertGraphValid, validateConnection } from "./validation";
import type { ComponentRegistry } from "../registry/registry";

function createId(prefix: string): string {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

function cloneConfig(config: Record<string, unknown>): Record<string, unknown> {
  return structuredClone(config);
}

export interface AddNodeOptions {
  id?: string;
  position?: GraphPoint;
  config?: Record<string, unknown>;
  presentation?: PresentationHints;
}

export function addNode(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  componentType: string,
  options: AddNodeOptions = {},
): ApplicationGraph {
  const definition = registry.latest(componentType);
  if (!definition) throw new Error(`Component type ${componentType} is not registered.`);
  const config = { ...structuredClone(definition.defaultConfig), ...options.config };
  const parsed = definition.configSchema.safeParse(config);
  if (!parsed.success || !parsed.data || typeof parsed.data !== "object" || Array.isArray(parsed.data)) {
    throw new Error(`Invalid ${definition.name} configuration: ${parsed.error?.issues[0]?.message ?? "expected an object"}.`);
  }
  const id = options.id ?? createId("node");
  if (graph.nodes.some((node) => node.id === id)) throw new Error(`Component id ${id} already exists.`);
  const position = options.position ?? { x: 120 + graph.nodes.length * 28, y: 120 + graph.nodes.length * 24 };
  const node: ComponentInstance = {
    id,
    componentType: definition.type,
    componentVersion: definition.version,
    config: parsed.data as Record<string, unknown>,
  };
  return {
    ...graph,
    nodes: [...graph.nodes, node],
    editorLayout: {
      ...graph.editorLayout,
      positions: { ...graph.editorLayout.positions, [id]: position },
      sizes: { ...graph.editorLayout.sizes },
    },
    presentation: {
      ...graph.presentation,
      nodes: {
        ...graph.presentation.nodes,
        [id]: {
          visible: definition.category !== "logic" && definition.presentation?.visibleByDefault !== false,
          group: "Components",
          order: graph.nodes.length,
          minWidth: definition.presentation?.minWidth,
          preferredWidth: definition.presentation?.preferredWidth,
          maxWidth: definition.presentation?.maxWidth,
          ...options.presentation,
        },
      },
    },
  };
}

export function removeNode(graph: ApplicationGraph, nodeId: string): ApplicationGraph {
  if (!graph.nodes.some((node) => node.id === nodeId)) return graph;
  const positions = { ...graph.editorLayout.positions };
  const sizes = { ...graph.editorLayout.sizes };
  const presentationNodes = { ...graph.presentation.nodes };
  delete positions[nodeId];
  delete sizes[nodeId];
  delete presentationNodes[nodeId];
  return {
    ...graph,
    nodes: graph.nodes.filter((node) => node.id !== nodeId),
    connections: graph.connections.filter((edge) => edge.source.nodeId !== nodeId && edge.target.nodeId !== nodeId),
    editorLayout: { ...graph.editorLayout, positions, sizes },
    presentation: { ...graph.presentation, nodes: presentationNodes },
  };
}

export function duplicateNode(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  nodeId: string,
  id = createId("node"),
): ApplicationGraph {
  const original = graph.nodes.find((node) => node.id === nodeId);
  if (!original) throw new Error(`Component ${nodeId} does not exist.`);
  const position = graph.editorLayout.positions[nodeId] ?? { x: 100, y: 100 };
  const hints = graph.presentation.nodes[nodeId] ?? {};
  return addNode(graph, registry, original.componentType, {
    id,
    position: { x: position.x + 36, y: position.y + 36 },
    config: cloneConfig(original.config),
    presentation: { ...hints, order: (hints.order ?? graph.nodes.length) + 1 },
  });
}

export function updateNode(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  nodeId: string,
  patch: Partial<Pick<ComponentInstance, "config">>,
): ApplicationGraph {
  const current = graph.nodes.find((node) => node.id === nodeId);
  if (!current) throw new Error(`Component ${nodeId} does not exist.`);
  const definition = registry.require(current.componentType, current.componentVersion);
  const config = patch.config ? { ...current.config, ...patch.config } : current.config;
  const parsed = definition.configSchema.safeParse(config);
  if (!parsed.success || !parsed.data || typeof parsed.data !== "object" || Array.isArray(parsed.data)) {
    throw new Error(`Invalid ${definition.name} configuration: ${parsed.error?.issues[0]?.message ?? "expected an object"}.`);
  }
  return {
    ...graph,
    nodes: graph.nodes.map((node) => node.id === nodeId ? { ...node, config: parsed.data as Record<string, unknown> } : node),
  };
}

export function updateConfiguration(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  nodeId: string,
  config: Record<string, unknown>,
): ApplicationGraph {
  return updateNode(graph, registry, nodeId, { config });
}

export function updatePresentation(
  graph: ApplicationGraph,
  nodeId: string,
  patch: PresentationHints,
): ApplicationGraph {
  if (!graph.nodes.some((node) => node.id === nodeId)) throw new Error(`Component ${nodeId} does not exist.`);
  return {
    ...graph,
    presentation: {
      ...graph.presentation,
      nodes: {
        ...graph.presentation.nodes,
        [nodeId]: { ...graph.presentation.nodes[nodeId], ...patch },
      },
    },
  };
}

export function updateEditorLayout(
  graph: ApplicationGraph,
  nodeId: string,
  value: { position?: GraphPoint; size?: GraphSize },
): ApplicationGraph {
  if (!graph.nodes.some((node) => node.id === nodeId)) throw new Error(`Component ${nodeId} does not exist.`);
  return {
    ...graph,
    editorLayout: {
      positions: value.position
        ? { ...graph.editorLayout.positions, [nodeId]: value.position }
        : graph.editorLayout.positions,
      sizes: value.size
        ? { ...graph.editorLayout.sizes, [nodeId]: value.size }
        : graph.editorLayout.sizes,
    },
  };
}

export function connectPorts(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  connection: Omit<ComponentConnection, "id"> & { id?: string },
): ApplicationGraph {
  const issue = validateConnection(graph, registry, connection);
  if (issue) throw new Error(issue);
  const edge: ComponentConnection = {
    ...connection,
    id: connection.id ?? createId("edge"),
  };
  const next = { ...graph, connections: [...graph.connections, edge] };
  assertGraphValid(next, registry);
  return next;
}

export function disconnectPorts(graph: ApplicationGraph, connectionId: string): ApplicationGraph {
  return { ...graph, connections: graph.connections.filter((edge) => edge.id !== connectionId) };
}

export type GraphOperation =
  | { type: "addNode"; componentType: string; options?: AddNodeOptions }
  | { type: "removeNode"; nodeId: string }
  | { type: "duplicateNode"; nodeId: string; id?: string }
  | { type: "updateNode"; nodeId: string; patch: Partial<Pick<ComponentInstance, "config">> }
  | { type: "updatePresentation"; nodeId: string; patch: PresentationHints }
  | { type: "updateEditorLayout"; nodeId: string; value: { position?: GraphPoint; size?: GraphSize } }
  | { type: "connect"; connection: Omit<ComponentConnection, "id"> & { id?: string } }
  | { type: "disconnect"; connectionId: string };

export function applyPatch(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  operations: GraphOperation[],
): ApplicationGraph {
  const next = operations.reduce<ApplicationGraph>((draft, operation) => {
    switch (operation.type) {
      case "addNode": return addNode(draft, registry, operation.componentType, operation.options);
      case "removeNode": return removeNode(draft, operation.nodeId);
      case "duplicateNode": return duplicateNode(draft, registry, operation.nodeId, operation.id);
      case "updateNode": return updateNode(draft, registry, operation.nodeId, operation.patch);
      case "updatePresentation": return updatePresentation(draft, operation.nodeId, operation.patch);
      case "updateEditorLayout": return updateEditorLayout(draft, operation.nodeId, operation.value);
      case "connect": return connectPorts(draft, registry, operation.connection);
      case "disconnect": return disconnectPorts(draft, operation.connectionId);
    }
  }, graph);
  assertGraphValid(next, registry);
  return next;
}
