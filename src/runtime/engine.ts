import type { ApplicationGraph, JsonValue, RuntimeCheckpoint } from "../graph/types";
import { validateGraph, isValueCompatible } from "../graph/validation";
import type { ComponentRegistry } from "../registry/registry";
import type { ComponentDefinition } from "../registry/types";
import type { RuntimeSnapshot } from "./types";

export function emptyRuntimeCheckpoint(): RuntimeCheckpoint {
  return { inputValues: {} };
}

export function setInputValue(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  checkpoint: RuntimeCheckpoint,
  nodeId: string,
  portId: string,
  value: JsonValue,
): RuntimeCheckpoint {
  const node = graph.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) throw new Error(`Component ${nodeId} does not exist.`);
  const definition = registry.require(node.componentType, node.componentVersion);
  if (definition.category !== "input") throw new Error(`${definition.name} is not an input component.`);
  const port = definition.outputs.find((candidate) => candidate.id === portId);
  if (!port) throw new Error(`Output port ${portId} does not exist on ${definition.name}.`);
  if (!isValueCompatible(value, port.schema)) throw new Error(`Value is not valid for ${port.name}.`);
  if (typeof value === "number") {
    const minimum = node.config.min;
    const maximum = node.config.max;
    if (typeof minimum === "number" && value < minimum) throw new Error(`${port.name} must be at least ${minimum}.`);
    if (typeof maximum === "number" && value > maximum) throw new Error(`${port.name} must be at most ${maximum}.`);
  }
  return {
    ...checkpoint,
    inputValues: {
      ...checkpoint.inputValues,
      [nodeId]: { ...checkpoint.inputValues[nodeId], [portId]: value },
    },
  };
}

function topologicalOrder(graph: ApplicationGraph): string[] {
  const nodeOrder = new Map(graph.nodes.map((node, index) => [node.id, index]));
  const indegree = new Map(graph.nodes.map((node) => [node.id, 0]));
  const outgoing = new Map(graph.nodes.map((node) => [node.id, [] as string[]]));
  for (const edge of graph.connections) {
    if (edge.kind !== "data" || !indegree.has(edge.source.nodeId) || !indegree.has(edge.target.nodeId)) continue;
    indegree.set(edge.target.nodeId, (indegree.get(edge.target.nodeId) ?? 0) + 1);
    outgoing.get(edge.source.nodeId)?.push(edge.target.nodeId);
  }
  const pending = [...indegree.entries()]
    .filter(([, value]) => value === 0)
    .map(([id]) => id)
    .sort((left, right) => (nodeOrder.get(left) ?? 0) - (nodeOrder.get(right) ?? 0));
  const order: string[] = [];
  while (pending.length > 0) {
    const id = pending.shift()!;
    order.push(id);
    for (const target of outgoing.get(id) ?? []) {
      const remaining = (indegree.get(target) ?? 1) - 1;
      indegree.set(target, remaining);
      if (remaining === 0) {
        pending.push(target);
        pending.sort((left, right) => (nodeOrder.get(left) ?? 0) - (nodeOrder.get(right) ?? 0));
      }
    }
  }
  return order;
}

function resolveInputs(
  graph: ApplicationGraph,
  nodeId: string,
  definition: ComponentDefinition,
  outputs: RuntimeSnapshot["outputs"],
  statuses: RuntimeSnapshot["statuses"],
): Record<string, JsonValue | undefined> {
  const inputs: Record<string, JsonValue | undefined> = {};
  for (const port of definition.inputs) {
    const edge = graph.connections.find((candidate) => candidate.kind === "data"
      && candidate.target.nodeId === nodeId && candidate.target.portId === port.id);
    if (edge) {
      if (statuses[edge.source.nodeId] === "error") {
        throw new Error(`Upstream component ${edge.source.nodeId} did not produce a value.`);
      }
      const value = outputs[edge.source.nodeId]?.[edge.source.portId];
      if (value === undefined) throw new Error(`Connection to ${port.name} has no runtime value.`);
      if (!isValueCompatible(value, port.schema)) throw new Error(`Value connected to ${port.name} does not match its port type.`);
      inputs[port.id] = value;
    } else if (port.defaultValue !== undefined) {
      inputs[port.id] = port.defaultValue;
    } else if (port.required) {
      throw new Error(`${definition.name} needs a value for ${port.name}.`);
    }
  }
  return inputs;
}

function executeNode(
  graph: ApplicationGraph,
  nodeId: string,
  definition: ComponentDefinition,
  config: Record<string, unknown>,
  checkpoint: RuntimeCheckpoint,
  outputs: RuntimeSnapshot["outputs"],
  statuses: RuntimeSnapshot["statuses"],
): Record<string, JsonValue> {
  let inputValue: JsonValue | undefined;
  const inputs = definition.category === "input"
    ? {}
    : resolveInputs(graph, nodeId, definition, outputs, statuses);
  if (definition.category === "input") {
    const saved = checkpoint.inputValues[nodeId]?.value;
    const initial = config.value;
    if (typeof saved === "number") inputValue = saved;
    else if (typeof initial === "number") inputValue = initial;
    else throw new Error(`${definition.name} needs a numeric default value.`);
  }

  const result = definition.execute({ nodeId, config, inputs, inputValue });
  const validated: Record<string, JsonValue> = {};
  for (const port of definition.outputs) {
    const value = result[port.id];
    if (value === undefined) {
      if (port.required) throw new Error(`${definition.name} did not produce ${port.name}.`);
      continue;
    }
    if (!isValueCompatible(value, port.schema)) throw new Error(`${definition.name} produced an invalid value for ${port.name}.`);
    validated[port.id] = value;
  }
  return validated;
}

export function runGraph(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  checkpoint: RuntimeCheckpoint = emptyRuntimeCheckpoint(),
): RuntimeSnapshot {
  const errors = validateGraph(graph, registry).filter((issue) => issue.severity === "error");
  if (errors.length > 0) throw new Error(errors[0]!.message);

  const snapshot: RuntimeSnapshot = {
    inputValues: checkpoint.inputValues,
    outputs: {},
    statuses: {},
    errors: {},
    executionOrder: [],
  };
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  for (const nodeId of topologicalOrder(graph)) {
    const node = byId.get(nodeId)!;
    snapshot.executionOrder.push(nodeId);
    try {
      const definition = registry.require(node.componentType, node.componentVersion);
      const parsedConfig = definition.configSchema.parse(node.config);
      if (!parsedConfig || typeof parsedConfig !== "object" || Array.isArray(parsedConfig)) {
        throw new Error(`${definition.name} configuration must be an object.`);
      }
      snapshot.outputs[nodeId] = executeNode(
        graph,
        nodeId,
        definition,
        parsedConfig as Record<string, unknown>,
        checkpoint,
        snapshot.outputs,
        snapshot.statuses,
      );
      snapshot.statuses[nodeId] = "ready";
    } catch (error) {
      snapshot.outputs[nodeId] = {};
      snapshot.statuses[nodeId] = "error";
      snapshot.errors[nodeId] = error instanceof Error ? error.message : "Component execution failed.";
    }
  }
  return snapshot;
}
