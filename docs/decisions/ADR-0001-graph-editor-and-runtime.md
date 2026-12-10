# ADR-0001: Keep the application graph independent of the editor

## Status

Accepted for the first implementation.

## Context

Malleable needs a visual graph editor, a typed reactive runtime, JSON persistence and a Display Mode projection. The durable graph must not become coupled to a particular canvas library.

## Decision

- Use `@xyflow/react` as the Edit/Dev canvas adapter. It supplies node/edge interaction and a dotted background; the project is MIT licensed. The serialized graph uses Malleable's own node, port and connection types.
- Implement the MVP runtime as a small deterministic topological evaluator in plain TypeScript. It consumes the Malleable graph and registered built-ins without importing React or React Flow.
- Use Zod for config and import-boundary validation. Keep connection port schemas as JSON-compatible data.
- Use localStorage for the small local-first MVP document/checkpoint. Revisit IndexedDB when asset storage or graph size makes the synchronous browser store insufficient.
- Keep the application in one focused Vite app with meaningful modules until a second package consumer justifies package extraction.

## Alternatives considered

### Use Rete.js for editor and runtime

Rete.js is a MIT-licensed visual programming framework and its `rete-engine` dataflow plugin evaluates node graphs and caches outputs. It is a strong option if the framework adopts Rete's execution model. For this MVP, it would either replace the requested React Flow-style editor or require mapping between two node models. That creates coupling before Malleable's own graph/runtime contract is validated. Keep it as a future adapter/evaluator candidate.

### Use React Flow as both graph editor and application data model

This would reduce mapping code, but would make exported apps depend on editor-specific node/edge fields and layout semantics. It conflicts with the handoff's requirement that the graph survive replacement of the editor and that Display layout be independent from canvas coordinates.

### Use a general workflow engine

External effects, event control flow, asynchronous cancellation and durable job execution are future concerns. A workflow engine would enlarge the trusted execution boundary for a first synchronous mortgage example without improving its core requirements.

## Consequences

The UI must map graph nodes/edges into React Flow objects and call the authoring API when a user edits them. Runtime tests can import only graph, registry and runtime modules. Later, additional editors or headless CLI/MCP callers can use the same application graph and authoring operations.

## References

- [React Flow quick start](https://reactflow.dev/learn)
- [React Flow MIT license](https://github.com/xyflow/xyflow/blob/main/LICENSE)
- [Rete dataflow engine](https://retejs.org/docs/api/rete-engine/)
- [Rete MIT license](https://github.com/retejs/rete/blob/main/LICENSE)
- [Zod JSON Schema](https://zod.dev/json-schema)
