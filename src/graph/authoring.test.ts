import { describe, expect, it } from "vitest";
import { addNode, connectPorts, duplicateNode, removeNode } from "./authoring";
import type { ApplicationGraph } from "./types";
import { componentRegistry } from "../registry";
import { validateGraph } from "./validation";

function emptyGraph(): ApplicationGraph {
  return {
    id: "test",
    name: "Test",
    nodes: [],
    connections: [],
    editorLayout: { positions: {}, sizes: {} },
    presentation: { title: "Test", nodes: {}, breakpoints: { mobile: 720, desktop: 1024 } },
  };
}

describe("graph authoring", () => {
  it("adds, duplicates and removes nodes with their layout metadata", () => {
    const first = addNode(emptyGraph(), componentRegistry, "input.number", { id: "first" });
    const duplicate = duplicateNode(first, componentRegistry, "first", "second");
    const removed = removeNode(duplicate, "first");

    expect(duplicate.nodes).toHaveLength(2);
    expect(duplicate.connections).toHaveLength(0);
    expect(duplicate.editorLayout.positions.second).toBeDefined();
    expect(removed.nodes.map((node) => node.id)).toEqual(["second"]);
    expect(removed.editorLayout.positions.first).toBeUndefined();
  });

  it("rejects a cycle before committing a connection", () => {
    let graph = emptyGraph();
    graph = addNode(graph, componentRegistry, "logic.multiply", { id: "first" });
    graph = addNode(graph, componentRegistry, "logic.multiply", { id: "second" });
    graph = connectPorts(graph, componentRegistry, {
      id: "first-to-second",
      kind: "data",
      source: { nodeId: "first", portId: "product" },
      target: { nodeId: "second", portId: "left" },
    });

    expect(() => connectPorts(graph, componentRegistry, {
      id: "second-to-first",
      kind: "data",
      source: { nodeId: "second", portId: "product" },
      target: { nodeId: "first", portId: "left" },
    })).toThrow(/acyclic/i);
    expect(graph.connections).toHaveLength(1);
  });

  it("reports incomplete required ports without blocking a valid partial graph", () => {
    const graph = addNode(emptyGraph(), componentRegistry, "view.metric", { id: "metric" });
    const issues = validateGraph(graph, componentRegistry);
    expect(issues.filter((issue) => issue.severity === "error")).toHaveLength(0);
    expect(issues).toContainEqual(expect.objectContaining({ code: "unconnected-required-input", severity: "warning" }));
  });
});
