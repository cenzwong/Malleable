import { describe, expect, it } from "vitest";
import { createMortgageGraph } from "../examples/templates";
import { componentRegistry } from "../registry";
import { runGraph, setInputValue, emptyRuntimeCheckpoint } from "./engine";
import { calculateMortgage } from "./mortgage";

describe("mortgage calculation", () => {
  it("calculates the reference mortgage and annual schedule", () => {
    const result = calculateMortgage({
      propertyPrice: 450_000,
      depositPercent: 15,
      annualInterestRate: 4.2,
      termYears: 25,
    });

    expect(result.loanPrincipal).toBe(382_500);
    expect(result.monthlyPayment).toBeCloseTo(2061.45436579, 7);
    expect(result.totalInterest).toBeCloseTo(235_936.30973715, 6);
    expect(result.totalRepayment).toBeCloseTo(618_436.30973715, 6);
    expect(result.amortisationSchedule[0]?.year).toBe(1);
    expect(result.amortisationSchedule[0]?.paid).toBeCloseTo(24_737.45, 2);
    expect(result.amortisationSchedule[0]?.interest).toBeCloseTo(15_896.09, 2);
    expect(result.amortisationSchedule[0]?.balance).toBeCloseTo(373_658.64, 2);
    expect(result.amortisationSchedule.at(-1)?.balance).toBe(0);
  });

  it("handles a zero-interest mortgage without division by zero", () => {
    const result = calculateMortgage({
      propertyPrice: 120_000,
      depositPercent: 0,
      annualInterestRate: 0,
      termYears: 10,
    });

    expect(result.monthlyPayment).toBe(1_000);
    expect(result.totalInterest).toBe(0);
    expect(result.totalRepayment).toBe(120_000);
    expect(result.amortisationSchedule.at(-1)?.balance).toBe(0);
  });

  it("propagates input changes through the graph without changing graph state", () => {
    const graph = createMortgageGraph(componentRegistry);
    const checkpoint = setInputValue(graph, componentRegistry, emptyRuntimeCheckpoint(), "property-price", "value", 500_000);
    const runtime = runGraph(graph, componentRegistry, checkpoint);

    expect(runtime.outputs["mortgage-calculation"]?.loanPrincipal).toBe(425_000);
    expect(runtime.outputs["monthly-payment"]?.value).toBeCloseTo(2_290.505, 2);
    expect(graph.nodes.find((node) => node.id === "property-price")?.config.value).toBe(450_000);
    expect(runtime.statuses["mortgage-calculation"]).toBe("ready");
  });

  it("rejects input values outside component configuration bounds", () => {
    const graph = createMortgageGraph(componentRegistry);
    expect(() => setInputValue(graph, componentRegistry, emptyRuntimeCheckpoint(), "deposit-percent", "value", 101))
      .toThrow("Value must be at most 100.");
  });
});
