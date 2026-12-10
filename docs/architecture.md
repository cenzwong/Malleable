# Architecture

## Product boundary

The application graph is the durable application definition. React Flow is only one editor for that definition. The same graph is executed without React and projected into Display Mode without reading editor coordinates.

The MVP provides a complete vertical slice for the mortgage calculator, plus a second small app built from the same registered components and runtime. Dev Mode now includes the first Phase 5 slice: authoring, testing, versioning and persisting bounded numeric formula components. AI authoring, recursive composites, unrestricted executable artifacts and external side-effect components remain future capabilities; the handoff explicitly makes AI unnecessary for proving the initial architecture and defers composite work.

## Responsibilities

```text
Human / programmatic author
             |
             v
       Authoring API
             |
             v
 Versioned application graph <----> JSON import/export and local persistence
       |                 |
       v                 v
 Pure TypeScript      Presentation projection
 graph runtime        (visible nodes, groups, order, widths)
       |                 |
       +--------+--------+
                v
     React Flow editor / React renderer
```

- **Graph state** contains application metadata, component instances, typed connections, canvas positions/sizes, and presentation hints. It contains no closures or executable code.
- **Runtime state** contains user-entered input values, computed outputs, execution statuses and diagnostics. It is stored separately from graph state, so moving a node cannot reset its inputs.
- **Presentation state** is derived from the graph's presentation metadata and the available container width. It never reads canvas coordinates.
- **Component registry** resolves `(type, version)` to an input/output contract, Zod configuration schema, implementation reference and renderer category. Custom formula versions compile from a serializable arithmetic specification into a bounded AST.
- **Authoring API** performs immutable graph operations, validates connections and graph structure, and exposes patch, history and import/export operations. UI gestures call this API.
- **Editor adapter** maps graph nodes and connections to React Flow objects. React Flow objects are never serialized as the application definition.

## Architecture review and choices

The handoff's main risk is the breadth of its future platform compared with its first useful app. The vertical slice must establish graph/runtime/presentation independence before adding providers, arbitrary code or package boundaries. This implementation keeps a focused React + Vite app with explicit modules rather than creating a package for each responsibility before a second consumer exists.

React Flow provides node/edge editing, handles, selection, zoom and panning. Its official quick start recommends it as an installable React component and its project is MIT licensed ([quick start](https://reactflow.dev/learn), [license](https://github.com/xyflow/xyflow/blob/main/LICENSE)). Rete.js was evaluated because its separate engine exposes dataflow evaluation and node output caching ([dataflow engine](https://retejs.org/docs/api/rete-engine/), [license](https://github.com/retejs/rete/blob/main/LICENSE)). Rete is capable, but would introduce a second node/connection model or couple the durable graph runtime to its editor-oriented API. A deterministic topological evaluator is smaller for this MVP and leaves a future Rete adapter possible without changing the graph format.

Zod validates application and component configuration at import boundaries. The durable port format remains JSON Schema-compatible plain data. Zod's JSON Schema export is available, but the experimental JSON Schema-to-Zod importer is not needed ([Zod JSON Schema docs](https://zod.dev/json-schema)).

## Initial implementation plan

1. Define the serialisable graph, versioned component contract, registry, validation and pure authoring operations.
2. Add the pure synchronous DAG runtime, mortgage calculations and independent zero-interest validation.
3. Seed the mortgage graph and a second generic monthly-budget graph from the same component registry.
4. Add graph editing with React Flow, typed connection checks, add/remove/duplicate, configuration, resize and undo/redo.
5. Add the graph projection and responsive Display Mode; keep runtime state across mode changes and graph layout edits.
6. Add Dev inspection, local persistence, versioned import/export, unit tests and a browser-based visual review.

## Persistence and error policy

The MVP stores one graph and its runtime checkpoint per app in versioned localStorage keys. This keeps deployment endpoint-free and avoids adding an IndexedDB abstraction before the graph size warrants it. Imports are parsed, version-checked, registry-checked and graph-validated before the current document is replaced. Invalid connections and malformed data produce visible errors; they are never silently coerced into a valid graph.

External effects, async cancellation, events, code artifacts and sandboxing are outside the MVP runtime. They require explicit execution policies and security controls before they can be registered.
