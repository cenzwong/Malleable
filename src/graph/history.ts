import type { ApplicationGraph } from "./types";

export interface GraphHistory {
  past: ApplicationGraph[];
  present: ApplicationGraph;
  future: ApplicationGraph[];
}

export function createGraphHistory(graph: ApplicationGraph): GraphHistory {
  return { past: [], present: graph, future: [] };
}

export function commitGraph(history: GraphHistory, graph: ApplicationGraph): GraphHistory {
  if (graph === history.present) return history;
  return {
    past: [...history.past, history.present].slice(-100),
    present: graph,
    future: [],
  };
}

export function undoGraph(history: GraphHistory): GraphHistory {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1]!;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoGraph(history: GraphHistory): GraphHistory {
  if (history.future.length === 0) return history;
  const [next, ...remaining] = history.future;
  return {
    past: [...history.past, history.present],
    present: next!,
    future: remaining,
  };
}
