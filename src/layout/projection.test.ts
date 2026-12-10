import { describe, expect, it } from "vitest";
import { createMortgageGraph } from "../examples/templates";
import { componentRegistry } from "../registry";
import { projectGraph } from "./projection";

describe("presentation projection", () => {
  it("omits logic nodes and uses presentation order instead of canvas coordinates", () => {
    const graph = createMortgageGraph(componentRegistry);
    const projected = projectGraph(graph, componentRegistry, 1280);
    const ids = projected.groups.flatMap((group) => group.nodes.map((node) => node.instanceId));

    expect(projected.viewport).toBe("desktop");
    expect(ids).not.toContain("mortgage-calculation");
    expect(ids).toEqual([
      "property-price",
      "deposit-percent",
      "interest-rate",
      "term-years",
      "monthly-payment",
      "loan-principal",
      "total-interest",
      "balance-chart",
      "amortisation-table",
      "mortgage-explanation",
    ]);
    expect(projectGraph(graph, componentRegistry, 390).viewport).toBe("mobile");
  });
});
