import type { ApplicationGraph, ComponentConnection, JsonSchema, JsonValue } from "./types";
import type { ComponentDefinition, PortDefinition } from "../registry/types";
import type { ComponentRegistry } from "../registry/registry";

export interface ValidationIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
  nodeId?: string;
  connectionId?: string;
}

function schemaAccepts(schema: JsonSchema, value: JsonValue): boolean {
  if (schema.type) {
    const actualType = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (schema.type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value)) return false;
    } else if (schema.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) return false;
    } else if (schema.type !== actualType) {
      return false;
    }
  }
  if (schema.enum && !schema.enum.some((candidate) => JSON.stringify(candidate) === JSON.stringify(value))) return false;
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) return false;
    if (schema.maximum !== undefined && value > schema.maximum) return false;
  }
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) return false;
    if (schema.maxLength !== undefined && value.length > schema.maxLength) return false;
  }
  if (Array.isArray(value) && schema.items) {
    return value.every((item) => schemaAccepts(schema.items!, item));
  }
  return true;
}

export function isValueCompatible(value: JsonValue, schema: JsonSchema): boolean {
  return schemaAccepts(schema, value);
}

export function arePortTypesCompatible(source: JsonSchema, target: JsonSchema): boolean {
  if (!target.type || !source.type) return true;
  if (source.type === target.type) return true;
  return source.type === "integer" && target.type === "number";
}

function findPort(definition: ComponentDefinition, direction: "input" | "output", portId: string): PortDefinition | undefined {
  const ports = direction === "input" ? definition.inputs : definition.outputs;
  return ports.find((port) => port.id === portId);
}

function definitionForNode(graph: ApplicationGraph, nodeId: string, registry: ComponentRegistry): ComponentDefinition | undefined {
  const node = graph.nodes.find((candidate) => candidate.id === nodeId);
  return node ? registry.get(node.componentType, node.componentVersion) : undefined;
}

function hasPath(graph: ApplicationGraph, start: string, destination: string): boolean {
  if (start === destination) return true;
  const visited = new Set<string>();
  const pending = [start];
  while (pending.length > 0) {
    const current = pending.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const edge of graph.connections) {
      if (edge.kind !== "data" || edge.source.nodeId !== current) continue;
      if (edge.target.nodeId === destination) return true;
      pending.push(edge.target.nodeId);
    }
  }
  return false;
}

export function validateConnection(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  candidate: Omit<ComponentConnection, "id">,
): string | undefined {
  const sourceDefinition = definitionForNode(graph, candidate.source.nodeId, registry);
  const targetDefinition = definitionForNode(graph, candidate.target.nodeId, registry);
  if (!sourceDefinition || !targetDefinition) return "Both connected components must exist in the registry.";
  if (candidate.source.nodeId === candidate.target.nodeId) return "A component cannot connect to itself.";

  const sourcePort = findPort(sourceDefinition, "output", candidate.source.portId);
  const targetPort = findPort(targetDefinition, "input", candidate.target.portId);
  if (!sourcePort) return `Output port ${candidate.source.portId} does not exist on ${sourceDefinition.name}.`;
  if (!targetPort) return `Input port ${candidate.target.portId} does not exist on ${targetDefinition.name}.`;
  if (candidate.kind !== sourcePort.kind || candidate.kind !== targetPort.kind) {
    return "Connection kind must match both port kinds.";
  }
  if (candidate.kind === "event") return "Event execution is not available in this MVP.";
  if (!arePortTypesCompatible(sourcePort.schema, targetPort.schema)) {
    return `Port types are incompatible (${sourcePort.schema.type ?? "any"} → ${targetPort.schema.type ?? "any"}).`;
  }
  if (graph.connections.some((edge) => edge.source.nodeId === candidate.source.nodeId
    && edge.source.portId === candidate.source.portId
    && edge.target.nodeId === candidate.target.nodeId
    && edge.target.portId === candidate.target.portId)) {
    return "That connection already exists.";
  }
  if (graph.connections.some((edge) => edge.target.nodeId === candidate.target.nodeId && edge.target.portId === candidate.target.portId)) {
    return "This input already has a connection.";
  }
  if (candidate.kind === "data" && hasPath(graph, candidate.target.nodeId, candidate.source.nodeId)) {
    return "Data connections must remain acyclic.";
  }
  return undefined;
}

export function validateGraph(graph: ApplicationGraph, registry: ComponentRegistry): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const nodeById = new Map<string, ApplicationGraph["nodes"][number]>();

  for (const node of graph.nodes) {
    if (nodeById.has(node.id)) {
      issues.push({ code: "duplicate-node-id", severity: "error", nodeId: node.id, message: `Duplicate component id: ${node.id}.` });
      continue;
    }
    nodeById.set(node.id, node);
    const definition = registry.get(node.componentType, node.componentVersion);
    if (!definition) {
      issues.push({ code: "missing-definition", severity: "error", nodeId: node.id, message: `No registered definition for ${node.componentType}@${node.componentVersion}.` });
    } else {
      const parsed = definition.configSchema.safeParse(node.config);
      if (!parsed.success) {
        issues.push({ code: "invalid-config", severity: "error", nodeId: node.id, message: `${definition.name} has invalid configuration: ${parsed.error.issues[0]?.message ?? "invalid value"}.` });
      }
      const incomingPorts = new Set(graph.connections
        .filter((edge) => edge.target.nodeId === node.id)
        .map((edge) => edge.target.portId));
      for (const input of definition.inputs) {
        if (input.required && !incomingPorts.has(input.id) && input.defaultValue === undefined) {
          issues.push({ code: "unconnected-required-input", severity: "warning", nodeId: node.id, message: `${definition.name} needs a value for ${input.name}.` });
        }
      }
    }
  }

  const connectionIds = new Set<string>();
  const connectedTargets = new Set<string>();
  const edgeKeys = new Set<string>();
  for (const edge of graph.connections) {
    if (connectionIds.has(edge.id)) {
      issues.push({ code: "duplicate-connection-id", severity: "error", connectionId: edge.id, message: `Duplicate connection id: ${edge.id}.` });
    }
    connectionIds.add(edge.id);
    const sourceNode = nodeById.get(edge.source.nodeId);
    const targetNode = nodeById.get(edge.target.nodeId);
    if (!sourceNode || !targetNode) {
      issues.push({ code: "dangling-connection", severity: "error", connectionId: edge.id, message: "A connection references a component that does not exist." });
      continue;
    }
    const sourceDefinition = registry.get(sourceNode.componentType, sourceNode.componentVersion);
    const targetDefinition = registry.get(targetNode.componentType, targetNode.componentVersion);
    if (!sourceDefinition || !targetDefinition) continue;
    const sourcePort = findPort(sourceDefinition, "output", edge.source.portId);
    const targetPort = findPort(targetDefinition, "input", edge.target.portId);
    if (!sourcePort || !targetPort) {
      issues.push({ code: "missing-port", severity: "error", connectionId: edge.id, message: "A connection references a port that is not defined by its component." });
      continue;
    }
    if (edge.kind !== sourcePort.kind || edge.kind !== targetPort.kind) {
      issues.push({ code: "port-kind-mismatch", severity: "error", connectionId: edge.id, message: "Connection kind must match both port kinds." });
    } else if (edge.kind === "event") {
      issues.push({ code: "unsupported-event", severity: "warning", connectionId: edge.id, message: "Event edges are stored but are not executed in this MVP." });
    }
    if (!arePortTypesCompatible(sourcePort.schema, targetPort.schema)) {
      issues.push({ code: "port-type-mismatch", severity: "error", connectionId: edge.id, message: `Port types are incompatible (${sourcePort.schema.type ?? "any"} → ${targetPort.schema.type ?? "any"}).` });
    }
    const targetKey = `${edge.target.nodeId}:${edge.target.portId}`;
    if (connectedTargets.has(targetKey)) {
      issues.push({ code: "multiple-input-sources", severity: "error", connectionId: edge.id, message: "An input port can have only one source in this MVP." });
    }
    connectedTargets.add(targetKey);
    const edgeKey = `${edge.source.nodeId}:${edge.source.portId}>${edge.target.nodeId}:${edge.target.portId}`;
    if (edgeKeys.has(edgeKey)) {
      issues.push({ code: "duplicate-connection", severity: "error", connectionId: edge.id, message: "Duplicate connection." });
    }
    edgeKeys.add(edgeKey);
  }

  const dataEdges = graph.connections.filter((edge) => edge.kind === "data");
  const nodeOrder = new Map(graph.nodes.map((node, index) => [node.id, index]));
  const indegree = new Map(graph.nodes.map((node) => [node.id, 0]));
  const outgoing = new Map(graph.nodes.map((node) => [node.id, [] as string[]]));
  for (const edge of dataEdges) {
    if (!indegree.has(edge.source.nodeId) || !indegree.has(edge.target.nodeId)) continue;
    indegree.set(edge.target.nodeId, (indegree.get(edge.target.nodeId) ?? 0) + 1);
    outgoing.get(edge.source.nodeId)?.push(edge.target.nodeId);
  }
  const queue = [...indegree.entries()]
    .filter(([, degree]) => degree === 0)
    .map(([id]) => id)
    .sort((left, right) => (nodeOrder.get(left) ?? 0) - (nodeOrder.get(right) ?? 0));
  let processed = 0;
  while (queue.length > 0) {
    const current = queue.shift()!;
    processed += 1;
    for (const target of outgoing.get(current) ?? []) {
      const nextDegree = (indegree.get(target) ?? 1) - 1;
      indegree.set(target, nextDegree);
      if (nextDegree === 0) queue.push(target);
    }
  }
  if (processed !== graph.nodes.length) {
    issues.push({ code: "data-cycle", severity: "error", message: "Data connections must form a directed acyclic graph." });
  }

  return issues;
}

export function assertGraphValid(graph: ApplicationGraph, registry: ComponentRegistry): void {
  const issue = validateGraph(graph, registry).find((entry) => entry.severity === "error");
  if (issue) throw new Error(issue.message);
}
