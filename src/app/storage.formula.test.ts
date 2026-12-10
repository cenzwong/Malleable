import { afterEach, describe, expect, it, vi } from "vitest";
import { createMortgageGraph } from "../examples/templates";
import { componentRegistry } from "../registry";
import { registerNumericFormula } from "../registry/formula";
import type { NumericFormulaSpec } from "../registry/types";
import { makeAppRecord, loadWorkspace, saveWorkspace, type WorkspaceState } from "./storage";

const spec: NumericFormulaSpec = {
  type: "logic.formula.storage-proof",
  version: "1.0.0",
  name: "Storage proof",
  expression: "amount + increment",
  inputs: [{ id: "amount", name: "Amount" }, { id: "increment", name: "Increment" }],
  output: { id: "value", name: "Value" },
  testCases: [{ inputs: { amount: 5, increment: 2 }, expected: 7 }],
};

describe("formula workspace persistence", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("saves and reloads the reusable formula catalog with the workspace", () => {
    registerNumericFormula(componentRegistry, spec);
    const graph = createMortgageGraph(componentRegistry);
    const workspace: WorkspaceState = {
      activeAppId: graph.id,
      apps: { [graph.id]: makeAppRecord(graph) },
      formulaComponents: [spec],
    };
    const values = new Map<string, string>();
    const localStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    };
    vi.stubGlobal("window", { localStorage });

    saveWorkspace(workspace);
    const saved = [...values.values()][0]!;
    const reloaded = loadWorkspace();

    expect(saved).toContain("formulaComponents");
    expect(reloaded.formulaComponents).toEqual([spec]);
    expect(componentRegistry.get(spec.type, spec.version)?.formulaSpec).toEqual(spec);
  });
});
