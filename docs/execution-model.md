# Execution model

## Runtime state

The runtime is plain TypeScript and accepts an `ApplicationGraph`, a registry and the current runtime checkpoint. It has no dependency on React, React Flow, the DOM or browser storage.

```ts
interface RuntimeCheckpoint {
  inputValues: Record<string, Record<string, JsonValue>>;
}

interface RuntimeSnapshot {
  inputValues: RuntimeCheckpoint["inputValues"];
  outputs: Record<string, Record<string, JsonValue>>;
  statuses: Record<string, "ready" | "error">;
  errors: Record<string, string>;
  executionOrder: string[];
}
```

Runtime state is separate so a graph layout edit cannot reset behavior. The saved checkpoint includes user-controlled inputs. Computed outputs and errors are derived again when an application opens.

## Synchronous data execution

1. Validate the graph and resolve definitions from the versioned registry.
2. Build node dependencies from data connections and reject cycles.
3. Topologically order nodes deterministically, preserving graph order for independent nodes.
4. For each node, resolve inputs from connected upstream outputs or the port's configured default.
5. Execute the registered deterministic implementation and validate every declared output.
6. Record output values, status, errors and order in a runtime snapshot.

Changing a number input updates only its runtime input value, then re-evaluates the dependent DAG. In the MVP the graph is small, so full deterministic reevaluation is simpler and safer than incremental invalidation. Nodes without reachable dependencies are still evaluated once so unconnected inputs and previews have a defined state.

## Mortgage calculation

The mortgage implementation validates finite non-negative price/rate, deposit in `[0, 100]`, and a positive term. Principal is `price * (1 - depositPercent / 100)`. For non-zero monthly rate, payment is `P * r / (1 - (1 + r)^(-n))`; for zero rate it is `P / n`. The yearly schedule is derived from monthly amortisation, and final rounding is for display only. This avoids division by zero and keeps interest totals consistent with monthly payments.

## Safety boundary

The runtime invokes built-in, synchronous, deterministic functions and Dev Mode numeric formulas compiled from a bounded arithmetic grammar. No JavaScript is deserialised or evaluated. Network calls, paid AI requests, local commands and mutations require explicit future execution policies, cancellation, permissions and sandbox/resource controls.

Event ports are represented in the schema for forward compatibility, but event-trigger execution is not implemented in this MVP. They cannot be silently treated as reactive data ports.
