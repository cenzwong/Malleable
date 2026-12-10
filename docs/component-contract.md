# Application graph and component contract

## Application document

An exported app is a plain JSON document with three independent parts:

```ts
interface ApplicationDocument {
  format: "malleable.application";
  schemaVersion: "1.0.0";
  graph: ApplicationGraph;
  runtimeState: RuntimeCheckpoint;
  formulaComponents?: NumericFormulaSpec[];
}

interface ApplicationGraph {
  id: string;
  name: string;
  nodes: ComponentInstance[];
  connections: ComponentConnection[];
  editorLayout: {
    positions: Record<string, { x: number; y: number }>;
    sizes?: Record<string, { width: number; height: number }>;
  };
  presentation: {
    title: string;
    description?: string;
    nodes: Record<string, PresentationHints>;
    breakpoints?: { mobile: number; desktop: number };
  };
}

interface ComponentInstance {
  id: string;
  componentType: string;
  componentVersion: string;
  config: Record<string, unknown>;
}

interface ComponentConnection {
  id: string;
  source: { nodeId: string; portId: string };
  target: { nodeId: string; portId: string };
  kind: "data" | "event";
}
```

Editor positions and sizes do not affect graph execution or Display Mode ordering. Presentation hints include visibility, group, order, priority and width constraints. The graph remains serialisable, human-readable and suitable for Git.

## Component definition

Built-in definitions are registered in application code. Dev Mode can also author data-only numeric formulas; Malleable validates and compiles these into registered definitions resolved by type and version. Instances store only identifiers, JSON configuration and their graph identity. They never store implementation functions.

```ts
interface PortDefinition {
  id: string;
  name: string;
  kind: "data" | "event";
  schema: JsonSchema;
  required?: boolean;
}

interface ComponentDefinition {
  type: string;
  version: string;
  name: string;
  category: "input" | "logic" | "presentation";
  inputs: PortDefinition[];
  outputs: PortDefinition[];
  configSchema: ZodType<Record<string, unknown>>;
  implementation: string;
  presentation?: { visibleByDefault: boolean; minWidth?: number; preferredWidth?: number; maxWidth?: number };
}
```

An implementation reference is a registry key, not code loaded from the graph. Configuration is parsed with its definition's Zod schema. Port values are checked against the supported JSON Schema subset before propagation. Connection validation verifies port existence, data/event kind, compatible types, single-source input policy, duplicate edges and data-cycle rules.

## Dev Mode numeric formulas

The first custom component authoring slice supports numeric inputs and one numeric output. An expression accepts finite numeric literals, declared input ids, parentheses, unary `+` and `-`, and the `+`, `-`, `*`, `/` and `^` operators. The parser builds a bounded arithmetic syntax tree; it never calls `eval`, `Function`, or code from an imported document. Every declared input is required, and non-finite inputs or results fail at runtime.

Each saved formula has a stable `logic.formula.<id>` type and a semantic `major.minor.patch` version. Saving an existing id creates its next patch version, preserving earlier definitions for graphs that already reference them. New nodes use the latest registered version. The workspace stores the reusable catalog locally; application JSON carries the exact formula versions referenced by its graph so an exported graph can be imported into a fresh registry. Test values and expected results are part of the formula data, and Dev Mode requires a passing test before saving.

```ts
interface NumericFormulaSpec {
  type: string;
  version: string;
  name: string;
  expression: string;
  inputs: Array<{ id: string; name: string }>;
  output: { id: string; name: string };
  testCases: Array<{ inputs: Record<string, number>; expected: number }>;
}
```

## MVP registry

- `input.number@1.0.0` — editable numeric value with an output port `value`.
- `logic.mortgage@1.0.0` — four numeric input ports; exposes principal, payment, interest, repayment and annual amortisation schedule.
- `logic.multiply@1.0.0` — two numeric inputs and one numeric output for the savings example.
- `view.metric@1.0.0` — one typed value input; title and format are configuration.
- `view.balance-chart@1.0.0` — consumes amortisation rows.
- `view.amortisation-table@1.0.0` — consumes amortisation rows.
- `view.markdown@1.0.0` — renders configured Markdown text with a typed data binding.
- `view.image@1.0.0`, `view.video@1.0.0`, and `view.audio@1.0.0` — render configured local or remote media references.

The mortgage app is made from four number inputs, one mortgage calculation and six presentation instances. The savings example uses two number inputs, `logic.multiply` and `view.metric`; neither app has a page-specific runtime or renderer.
