import { describe, expect, it } from "vitest";
import { createMortgageGraph, createSavingsGraph } from "../examples/templates";
import { componentRegistry } from "../registry";
import { emptyRuntimeCheckpoint, runGraph, setInputValue } from "../runtime/engine";
import { createApplicationDocument, parseApplicationDocument, serializeApplicationDocument } from "./document";

describe("portable application documents", () => {
  it("round-trips a mortgage graph and its runtime input state", () => {
    const graph = createMortgageGraph(componentRegistry);
    const runtimeState = setInputValue(graph, componentRegistry, emptyRuntimeCheckpoint(), "deposit-percent", "value", 20);
    const serialized = serializeApplicationDocument(createApplicationDocument(graph, runtimeState));
    const imported = parseApplicationDocument(serialized, componentRegistry);
    const runtime = runGraph(imported.graph, componentRegistry, imported.runtimeState);

    expect(imported.graph).toEqual(graph);
    expect(imported.runtimeState).toEqual(runtimeState);
    expect(runtime.outputs["monthly-payment"]?.value).toBeCloseTo(1_940.19, 2);
  });

  it("runs a second application template on the same framework runtime", () => {
    const graph = createSavingsGraph(componentRegistry);
    const runtime = runGraph(graph, componentRegistry, emptyRuntimeCheckpoint());

    expect(runtime.outputs["savings-total"]?.value).toBe(6_000);
    expect(runtime.statuses["savings-calculation"]).toBe("ready");
  });
});
