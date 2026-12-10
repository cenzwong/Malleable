import { describe, expect, it } from "vitest";
import { addNode, connectPorts } from "../graph/authoring";
import type { ApplicationGraph } from "../graph/types";
import { createApplicationDocument, parseApplicationDocument, serializeApplicationDocument } from "../graph/document";
import { createComponentRegistry } from "./builtins";
import { createNumericFormulaDefinition, evaluateNumericFormula, registerNumericFormula, runNumericFormulaTests } from "./formula";
import type { NumericFormulaSpec } from "./types";
import { emptyRuntimeCheckpoint, runGraph } from "../runtime/engine";

function formula(version: string, expression = "amount * rate"): NumericFormulaSpec {
  return {
    type: "logic.formula.fee-rate",
    version,
    name: "Fee rate",
    expression,
    inputs: [{ id: "amount", name: "Amount" }, { id: "rate", name: "Rate" }],
    output: { id: "value", name: "Value" },
    testCases: [{ inputs: { amount: 1000, rate: 0.05 }, expected: expression === "amount * rate" ? 50 : 1050 }],
  };
}

function graphWithFormula(spec: NumericFormulaSpec, registry: ReturnType<typeof createComponentRegistry>): ApplicationGraph {
  registerNumericFormula(registry, spec);
  let graph: ApplicationGraph = {
    id: "formula-graph",
    name: "Formula graph",
    nodes: [],
    connections: [],
    editorLayout: { positions: {}, sizes: {} },
    presentation: { title: "Formula graph", nodes: {}, breakpoints: { mobile: 720, desktop: 1024 } },
  };
  graph = addNode(graph, registry, "input.number", { id: "amount-source", config: { label: "Amount", value: 1000 } });
  graph = addNode(graph, registry, "input.number", { id: "rate-source", config: { label: "Rate", value: 0.05 } });
  graph = addNode(graph, registry, spec.type, { id: "calculation" });
  graph = connectPorts(graph, registry, { kind: "data", source: { nodeId: "amount-source", portId: "value" }, target: { nodeId: "calculation", portId: "amount" } });
  graph = connectPorts(graph, registry, { kind: "data", source: { nodeId: "rate-source", portId: "value" }, target: { nodeId: "calculation", portId: "rate" } });
  return graph;
}

describe("safe numeric formula components", () => {
  it("evaluates arithmetic precedence, parentheses, unary signs, and powers", () => {
    expect(evaluateNumericFormula("-(amount + 2) * rate^2", { amount: 3, rate: 2 }, ["amount", "rate"])).toBe(-20);
    expect(evaluateNumericFormula("2^3^2", {}, [])).toBe(512);
  });

  it("rejects code syntax, unknown inputs, missing values, and non-finite results", () => {
    expect(() => evaluateNumericFormula("amount.constructor", { amount: 1 }, ["amount"])).toThrow(/unexpected character/i);
    expect(() => evaluateNumericFormula("fetch(1)", { amount: 1 }, ["amount"])).toThrow(/unknown input/i);
    expect(() => evaluateNumericFormula("amount / 0", { amount: 1 }, ["amount"])).toThrow(/finite number/i);
    expect(() => evaluateNumericFormula("amount", {}, ["amount"])).toThrow(/finite number/i);
  });

  it("runs the saved test case against the compiled formula", () => {
    expect(runNumericFormulaTests(formula("1.0.0"))).toEqual([{ passed: true, actual: 50 }]);
    expect(runNumericFormulaTests({ ...formula("1.0.0"), testCases: [{ inputs: { amount: 1000, rate: 0.05 }, expected: 51 }] })).toEqual([{ passed: false, actual: 50 }]);
  });

  it("keeps exact versions available and adds new nodes using the latest version", () => {
    const registry = createComponentRegistry();
    const first = formula("1.0.0");
    const second = formula("1.0.1", "amount * (rate + 1)");
    registerNumericFormula(registry, first);
    const existingGraph = graphWithFormula(first, registry);
    registerNumericFormula(registry, second);

    expect(registry.get(first.type, first.version)?.formulaSpec).toEqual(first);
    expect(runGraph(existingGraph, registry).outputs.calculation?.value).toBe(50);
    expect(registry.latest(first.type)?.version).toBe("1.0.1");
    expect(addNode({ ...existingGraph, id: "new-graph" }, registry, first.type).nodes.at(-1)?.componentVersion).toBe("1.0.1");
    expect(createNumericFormulaDefinition(second).execute({ nodeId: "n", config: {}, inputs: { amount: 1000, rate: 0.05 } })).toEqual({ value: 1050 });
  });

  it("exports the exact used definition and imports it into a fresh registry", () => {
    const sourceRegistry = createComponentRegistry();
    const spec = formula("1.0.0");
    const graph = graphWithFormula(spec, sourceRegistry);
    const document = createApplicationDocument(graph, emptyRuntimeCheckpoint(), sourceRegistry);
    const targetRegistry = createComponentRegistry();
    const imported = parseApplicationDocument(serializeApplicationDocument(document), targetRegistry);
    const runtime = runGraph(imported.graph, targetRegistry);

    expect(imported.formulaComponents).toEqual([spec]);
    expect(runtime.outputs.calculation?.value).toBe(50);
    expect(targetRegistry.get(spec.type, spec.version)?.formulaSpec).toEqual(spec);
  });
});
