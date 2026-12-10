# Malleable

Malleable is a local-first application framework where a serialisable component graph is the source of truth. The first vertical slice is a mortgage calculator that runs in the framework, can be edited as a graph, and projects into a responsive application view.

## Modes

- **Display** renders visible input and presentation components as a normal responsive page. Processing nodes, ports and editor controls are hidden.
- **Edit** uses React Flow as an editor for the versioned application graph. Components remain interactive while values flow through explicit typed connections.
- **Dev** keeps the same graph visible and adds execution order, runtime state and component port inspection.

## Development

```sh
pnpm install
pnpm dev
```

Run the graph, runtime and layout checks with:

```sh
pnpm test
pnpm typecheck
pnpm build
```

## Architecture

The application schema, authoring operations, registry, runtime and presentation projection are independent of React Flow. See [Architecture](docs/architecture.md), [Component contract](docs/component-contract.md), [Execution model](docs/execution-model.md), [Layout engine](docs/layout-engine.md), and the [design specification](docs/design/design-system.md).

## Handoff

The supplied product brief remains at [handoff.md](handoff.md). The MVP deliberately defers provider-backed AI, arbitrary code execution, event-flow semantics and recursive composite components, as allowed by the handoff.
