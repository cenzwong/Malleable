import { addNode, connectPorts } from "../graph/authoring";
import type { ApplicationGraph, PresentationHints } from "../graph/types";
import type { ComponentRegistry } from "../registry/registry";

function emptyGraph(id: string, name: string, description: string): ApplicationGraph {
  return {
    id,
    name,
    description,
    nodes: [],
    connections: [],
    editorLayout: { positions: {}, sizes: {} },
    presentation: {
      title: name,
      description,
      nodes: {},
      breakpoints: { mobile: 720, desktop: 1024 },
    },
  };
}

function addSeedNode(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  componentType: string,
  id: string,
  position: { x: number; y: number },
  config: Record<string, unknown>,
  presentation: PresentationHints,
  size?: { width: number; height: number },
): ApplicationGraph {
  const next = addNode(graph, registry, componentType, { id, position, config, presentation });
  return size
    ? { ...next, editorLayout: { ...next.editorLayout, sizes: { ...next.editorLayout.sizes, [id]: size } } }
    : next;
}

function connect(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  id: string,
  sourceNode: string,
  sourcePort: string,
  targetNode: string,
  targetPort: string,
): ApplicationGraph {
  return connectPorts(graph, registry, {
    id,
    kind: "data",
    source: { nodeId: sourceNode, portId: sourcePort },
    target: { nodeId: targetNode, portId: targetPort },
  });
}

export function createMortgageGraph(registry: ComponentRegistry): ApplicationGraph {
  const description = "A larger deposit lowers the amount you borrow. Adjust the inputs to compare your options.";
  let graph = emptyGraph("mortgage-calculator", "Mortgage calculator", description);
  const inputHints = (order: number): PresentationHints => ({ visible: true, group: "Assumptions", order, preferredWidth: 260, minWidth: 210 });
  graph = addSeedNode(graph, registry, "input.number", "property-price", { x: 32, y: 48 }, {
    label: "Property price", value: 450000, min: 0, max: 5000000, step: 5000, format: "currency", currency: "USD",
  }, inputHints(0), { width: 230, height: 92 });
  graph = addSeedNode(graph, registry, "input.number", "deposit-percent", { x: 32, y: 164 }, {
    label: "Deposit", value: 15, min: 0, max: 100, step: 1, format: "percent", currency: "USD",
  }, inputHints(1), { width: 230, height: 92 });
  graph = addSeedNode(graph, registry, "input.number", "interest-rate", { x: 32, y: 280 }, {
    label: "Interest rate", value: 4.2, min: 0, max: 20, step: 0.1, format: "percent", currency: "USD",
  }, inputHints(2), { width: 230, height: 92 });
  graph = addSeedNode(graph, registry, "input.number", "term-years", { x: 32, y: 396 }, {
    label: "Term", value: 25, min: 1, max: 50, step: 1, format: "number", unit: "years", currency: "USD",
  }, inputHints(3), { width: 230, height: 92 });

  graph = addSeedNode(graph, registry, "logic.mortgage", "mortgage-calculation", { x: 360, y: 228 }, {
    label: "Mortgage calculation",
  }, { visible: false, group: "Processing", order: 4 }, { width: 270, height: 260 });

  graph = addSeedNode(graph, registry, "view.metric", "monthly-payment", { x: 716, y: 24 }, {
    title: "Monthly payment", format: "currency", currency: "USD",
  }, { visible: true, group: "Summary", order: 5, preferredWidth: 260 }, { width: 250, height: 92 });
  graph = addSeedNode(graph, registry, "view.metric", "loan-principal", { x: 716, y: 130 }, {
    title: "Loan principal", format: "currency", currency: "USD",
  }, { visible: true, group: "Summary", order: 6, preferredWidth: 260 }, { width: 250, height: 92 });
  graph = addSeedNode(graph, registry, "view.metric", "total-interest", { x: 716, y: 236 }, {
    title: "Total interest", format: "currency", currency: "USD",
  }, { visible: true, group: "Summary", order: 7, preferredWidth: 260 }, { width: 250, height: 92 });
  graph = addSeedNode(graph, registry, "view.balance-chart", "balance-chart", { x: 716, y: 342 }, {
    title: "Balance over time",
  }, { visible: true, group: "Balance", order: 8, preferredWidth: 760, minWidth: 320 }, { width: 270, height: 154 });
  graph = addSeedNode(graph, registry, "view.amortisation-table", "amortisation-table", { x: 716, y: 512 }, {
    title: "Amortisation schedule",
  }, { visible: true, group: "Schedule", order: 9, preferredWidth: 900, minWidth: 320 }, { width: 270, height: 168 });
  graph = addSeedNode(graph, registry, "view.markdown", "mortgage-explanation", { x: 716, y: 696 }, {
    title: "Explanation", template: "The total interest over the loan term is ${{value}}.",
  }, { visible: true, group: "Explanation", order: 10, preferredWidth: 720, minWidth: 240 }, { width: 270, height: 112 });

  graph = connect(graph, registry, "price-to-mortgage", "property-price", "value", "mortgage-calculation", "propertyPrice");
  graph = connect(graph, registry, "deposit-to-mortgage", "deposit-percent", "value", "mortgage-calculation", "depositPercent");
  graph = connect(graph, registry, "rate-to-mortgage", "interest-rate", "value", "mortgage-calculation", "annualInterestRate");
  graph = connect(graph, registry, "term-to-mortgage", "term-years", "value", "mortgage-calculation", "termYears");
  graph = connect(graph, registry, "mortgage-to-monthly", "mortgage-calculation", "monthlyPayment", "monthly-payment", "value");
  graph = connect(graph, registry, "mortgage-to-principal", "mortgage-calculation", "loanPrincipal", "loan-principal", "value");
  graph = connect(graph, registry, "mortgage-to-interest", "mortgage-calculation", "totalInterest", "total-interest", "value");
  graph = connect(graph, registry, "mortgage-to-chart", "mortgage-calculation", "amortisationSchedule", "balance-chart", "schedule");
  graph = connect(graph, registry, "mortgage-to-table", "mortgage-calculation", "amortisationSchedule", "amortisation-table", "schedule");
  graph = connect(graph, registry, "interest-to-explanation", "mortgage-calculation", "totalInterest", "mortgage-explanation", "value");
  return graph;
}

export function createSavingsGraph(registry: ComponentRegistry): ApplicationGraph {
  let graph = emptyGraph("savings-projection", "Savings projection", "Estimate how a regular contribution adds up over time.");
  graph = addSeedNode(graph, registry, "input.number", "monthly-contribution", { x: 48, y: 96 }, {
    label: "Monthly contribution", value: 500, min: 0, max: 10000, step: 50, format: "currency", currency: "USD",
  }, { visible: true, group: "Assumptions", order: 0 }, { width: 250, height: 92 });
  graph = addSeedNode(graph, registry, "input.number", "saving-months", { x: 48, y: 242 }, {
    label: "Months", value: 12, min: 1, max: 120, step: 1, format: "number", unit: "months", currency: "USD",
  }, { visible: true, group: "Assumptions", order: 1 }, { width: 250, height: 92 });
  graph = addSeedNode(graph, registry, "logic.multiply", "savings-calculation", { x: 396, y: 174 }, {
    label: "Multiply values",
  }, { visible: false, group: "Processing", order: 2 }, { width: 260, height: 150 });
  graph = addSeedNode(graph, registry, "view.metric", "savings-total", { x: 760, y: 194 }, {
    title: "Total saved in 12 months", format: "currency", currency: "USD",
  }, { visible: true, group: "Summary", order: 3 }, { width: 280, height: 100 });
  graph = connect(graph, registry, "contribution-to-multiply", "monthly-contribution", "value", "savings-calculation", "left");
  graph = connect(graph, registry, "months-to-multiply", "saving-months", "value", "savings-calculation", "right");
  graph = connect(graph, registry, "multiply-to-total", "savings-calculation", "product", "savings-total", "value");
  return graph;
}
