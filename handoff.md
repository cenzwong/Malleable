# Project Handoff — Malleable

## 1. Project Overview

**Working name:** Malleable

**Category:** Graph-native, AI-native, malleable application framework.

**Vision:**

Build a reusable application foundation where applications are represented as composable graphs of components rather than fixed pages or hardcoded layouts.

The framework should allow humans and LLMs to create, modify, connect, extend and rearrange application components without repeatedly rebuilding the entire application.

The long-term objective is to significantly reduce the development effort required to build future applications by accumulating reusable components, capabilities and application graphs.

**Core philosophy:**

> The application graph is the source of truth. The user interface is a projection of that graph.

## 2. Design Principles

- Everything is a component.
- Every component can expose inputs and outputs.
- Components communicate through explicit, typed connections.
- Application logic is independent of presentation.
- Layout is editable without modifying application logic.
- Applications remain editable after creation.
- Humans and AI use the same authoring operations.
- Code is a first-class citizen, not something to eliminate.
- Components and applications should be portable and reusable.
- The framework should be local-first, lightweight and infrastructure-independent.
- AI should enhance the framework but should not be required for applications to function.

## 3. Product Differentiation

Malleable is not intended to be another conventional no-code SaaS platform.

It should primarily be an embeddable application runtime and development framework, accompanied by a visual authoring environment.

Unlike conventional application development, where modifying an application often requires changing source code and rebuilding it, Malleable applications should remain structurally editable at runtime.

Unlike an ordinary dashboard builder, components should be computational units capable of exchanging data, emitting events, executing logic and exposing reusable capabilities.

The framework should support both visual programming and traditional code-based development.

## 4. Three Application Modes

### 4.1 Display Mode

The normal application consumption experience.

Requirements:

- Render the application as a conventional, polished webpage.
- Lock component positions against accidental editing.
- Hide graph connections, ports and development controls.
- Hide non-visual logic and processing nodes.
- Preserve component interactivity and reactive behaviour.
- Automatically adapt the layout to desktop, tablet and mobile.
- Support normal scrolling, navigation, sections and responsive layouts.
- Do not require users to pan or zoom around an infinite canvas.

Display Mode must not simply be a read-only version of React Flow. It should use a dedicated presentation renderer.

### 4.2 Edit Mode

The application composition and customisation experience.

Use a React Flow-style visual environment.

Users should be able to:

- Add, remove and duplicate components.
- Drag and reposition components freely.
- Resize visible components.
- Connect component inputs and outputs.
- Configure component properties.
- Add text, Markdown, images, video and audio.
- Group related components.
- Configure display order and visibility.
- Preview component outputs.
- Ask an LLM to modify the application.
- Switch directly back to Display Mode.
- Undo and redo modifications.
- Save and restore the application graph.

Components should remain interactive in Edit Mode where practical.

For example, a number input should still accept a value, and connected charts should update accordingly.

### 4.3 Dev Mode

The component development and capability authoring experience.

Dev Mode should share the same graph-based interaction model as Edit Mode but expose more technical capabilities.

Users should be able to:

- Create new component definitions.
- Define typed input and output ports.
- Implement component behaviour using code.
- Define component configuration schemas.
- Implement custom UI renderers.
- Inspect runtime state.
- Inspect incoming and outgoing data.
- Debug component execution.
- Define and execute component test cases.
- Compose multiple components into reusable subgraphs.
- Ask an LLM to generate or modify components.
- Register validated components in the component library.

Edit Mode primarily assembles capabilities.

Dev Mode creates and extends capabilities.

Display Mode consumes those capabilities.

All three modes must operate on the same underlying application model.

## 5. Core Architecture

The architecture should separate the following responsibilities:

```text
Human / LLM / CLI
         |
         v
Application Authoring API
         |
         v
Application Graph Specification
         |
         +-----------------------+
         |                       |
         v                       v
Reactive Graph Runtime     Presentation Engine
         |                       |
         v                       v
Component Execution        Adaptive Layout
         |                       |
         +-----------+-----------+
                     |
                     v
              Application UI
```

The application graph must remain independent of any specific graph editor or UI framework.

React Flow should be treated as an editor implementation, not the application data model.

## 6. Application Graph

An application consists of:

- Component definitions.
- Component instances.
- Typed connections.
- Configuration properties.
- Presentation metadata.
- Application metadata.
- References to external assets.
- Optional persisted application state.

Example:

```typescript
interface ApplicationGraph {
  schemaVersion: string;
  id: string;
  name: string;

  nodes: ComponentInstance[];
  edges: ComponentConnection[];

  editorLayout: EditorLayout;
  presentation: PresentationConfig;
}
```

Component definitions should be resolved through a versioned component registry.

Runtime state should be managed separately from the application definition, with explicit persistence policies.

Changing the layout must not reset application state or change application behaviour.

The graph format should be serialisable, exportable, human-readable and suitable for Git version control.

## 7. Component Model

A component is an independent computational unit with an explicit contract.

It may contain:

- Input ports.
- Output ports.
- Configuration.
- Internal state.
- Execution logic.
- Optional UI renderer.
- Presentation constraints.
- Lifecycle hooks.

Suggested conceptual interface:

```typescript
interface ComponentDefinition {
  type: string;
  version: string;
  name: string;
  category: string;

  inputs: PortDefinition[];
  outputs: PortDefinition[];

  configSchema: JSONSchema;

  implementation: ImplementationReference;
  renderer?: RendererReference;

  presentation?: PresentationHints;
}
```

A component instance represents a particular use of a component definition within an application.

```typescript
interface ComponentInstance {
  id: string;

  componentType: string;
  componentVersion: string;

  config: Record<string, unknown>;

  presentation?: PresentationHints;
}
```

Do not store executable JavaScript functions directly inside the serialised application graph.

Component implementations should be resolved through registered implementations or explicitly managed artifacts.

## 8. Component Categories

### Input Components

Examples:

- Number input.
- Text input.
- Slider.
- Dropdown.
- Checkbox.
- Date picker.
- File upload.
- Button.

These components expose user-controlled values or events.

### Presentation Components

Examples:

- Text.
- Markdown.
- KPI card.
- Table.
- Chart.
- Image.
- Video player.
- Audio player.
- Map.

These components consume data and render information.

They may also expose interaction state.

### Logic Components

Examples:

- Mathematical calculation.
- Formula.
- Filter.
- Conditional evaluation.
- Data transformation.
- Aggregation.
- Custom TypeScript function.

Logic components do not necessarily require a visible UI.

### Data Components

Examples:

- JSON source.
- CSV reader.
- HTTP request.
- REST API.
- Local storage.
- Database connector.

### AI Components

Examples:

- LLM inference.
- Translation.
- Transcription.
- Summarisation.
- Embedding.
- RAG.
- Tool execution.

### Composite Components

A composite component encapsulates an entire subgraph behind a defined input/output interface.

An application should eventually be capable of becoming a reusable component inside another application.

## 9. Typed Ports and Connections

Every connection should reference explicit component ports rather than relying on unrestricted global variables.

```typescript
interface PortDefinition {
  id: string;
  name: string;

  kind: "data" | "event";

  schema: JSONSchema;

  required?: boolean;
}
```

```typescript
interface ComponentConnection {
  id: string;

  source: {
    nodeId: string;
    portId: string;
  };

  target: {
    nodeId: string;
    portId: string;
  };

  kind: "data" | "event";
}
```

Example:

```text
PropertyPrice.value
        |
        v
MortgageCalculator.principal
        |
        v
MortgageCalculator.monthlyPayment
        |
        v
PaymentCard.value
```

The framework should support:

- One output connected to multiple inputs.
- Type validation when connecting ports.
- Reactive subscriptions.
- Inspection of current port values.
- Default values for unconnected inputs.
- Explicit component dependencies.
- Clear validation errors.
- Prevention of invalid connections.

For the MVP, restrict computational data connections to directed acyclic graphs.

Event connections should have separate execution semantics and should not be treated as ordinary reactive data connections.

## 10. Reactive Execution Runtime

The runtime is one of the most important parts of the framework.

When a component output changes, dependent components should automatically receive the updated value.

Example:

```text
Number Input
    |
    v
Calculation Component
    |
    +----------+-----------+
    |                      |
    v                      v
KPI Card                 Chart
```

Changing the number input should trigger recalculation and update both the KPI card and chart.

The runtime should eventually support:

- Dependency tracking.
- Incremental computation.
- Topological execution.
- Reactive data propagation.
- Batched updates.
- Async component execution.
- Loading and error states.
- Cancellation of outdated requests.
- Output caching.
- Component lifecycle management.
- Runtime inspection.
- Explicit event triggers.

Pure computation components may execute automatically when their inputs change.

Components with external side effects, such as paid AI requests, HTTP mutations or local command execution, must use explicit execution policies.

Changing a slider should not accidentally trigger hundreds of paid LLM API requests.

For the first implementation, prioritise synchronous deterministic computation and basic async execution.

## 11. Reference Application: Mortgage Calculator

Use a mortgage calculator as the first reference implementation.

The application must be assembled from independent components rather than implemented as a single hardcoded React page.

### Input components

- Property price.
- Deposit percentage.
- Mortgage interest rate.
- Mortgage term.

### Processing component

Mortgage calculation.

Inputs:

```text
propertyPrice: number
depositPercent: number
annualInterestRate: number
termYears: number
```

Outputs:

```text
loanPrincipal: number
monthlyPayment: number
totalInterest: number
totalRepayment: number
amortisationSchedule: array
```

### Presentation components

- Monthly repayment card.
- Loan principal card.
- Total interest card.
- Outstanding balance chart.
- Amortisation table.
- Markdown explanation.

### Required behaviour

Changing any input should update all connected outputs automatically.

The user should be able to:

- Add another output card.
- Connect it to an existing calculation output.
- Reposition components.
- Add explanatory text or a video.
- Remove a chart.
- Add a second calculation component for comparison.
- Switch between Edit and Display Mode.
- Export and re-import the entire application.

None of these changes should require modifying the mortgage calculator page source code.

Validate the mortgage calculation independently, including a zero-interest-rate case.

## 12. Adaptive Presentation Engine

Display layout must be separated from graph-editor coordinates.

There are three distinct concerns:

```text
Application Graph
    Defines behaviour and relationships.

Editor Layout
    Defines node coordinates on the visual canvas.

Presentation Layout
    Defines how visible components are displayed.
```

The Presentation Engine should perform a graph projection.

Suggested process:

1. Identify visible components.
2. Exclude processing-only nodes.
3. Resolve presentation groups.
4. Determine reading order.
5. Apply component size constraints.
6. Resolve the available screen width.
7. Generate a responsive layout.
8. Apply user-defined layout overrides.
9. Render the resulting application.

### Presentation metadata

```typescript
interface PresentationHints {
  visible?: boolean;

  group?: string;
  order?: number;
  priority?: number;

  minWidth?: number;
  preferredWidth?: number;
  maxWidth?: number;

  aspectRatio?: number;

  columnSpan?: number;

  collapsible?: boolean;
}
```

### Desktop

- Multi-column responsive grid.
- Related components grouped into sections.
- Support wider charts and tables.
- Use available horizontal space effectively.

### Mobile

- Primarily vertical scrolling.
- Full-width or compact components.
- Preserve semantic reading order.
- Use tabs or collapsible sections where appropriate.
- Avoid horizontal scrolling and canvas-style navigation.

### Automatic layout

Canvas coordinates may provide an initial hint for ordering and grouping, but should not be the sole source of display layout.

Data dependencies should not automatically determine visual hierarchy.

Use deterministic layout rules initially.

The same graph should produce consistent layouts without requiring an LLM.

Use CSS Grid, Flexbox and container queries wherever possible.

Allow explicit presentation overrides for desktop and mobile.

## 13. AI Authoring

AI integration should be divided into two capabilities.

### Graph Authoring

The LLM modifies an existing application by invoking structured operations.

Example request:

> Add a second mortgage calculator and compare the monthly repayments using a chart.

The LLM should:

- Discover existing components.
- Inspect available inputs and outputs.
- Add component instances.
- Connect compatible ports.
- Modify presentation metadata.
- Validate the proposed changes.

The LLM should not regenerate the entire application codebase.

### Component Authoring

If an appropriate component does not exist, the LLM may generate a new component definition and implementation.

The generated component must have:

- A clear input/output contract.
- A configuration schema.
- An implementation.
- An optional renderer.
- Test cases.
- A version identifier.

Generated components should be validated before registration.

AI-generated executable code must be isolated from trusted application code.

Arbitrary code execution should not be enabled until appropriate sandboxing, permissions and resource controls have been implemented.

## 14. Shared Authoring API

Human interactions, LLM tool calls and programmatic modifications should use the same operations.

Suggested API:

```typescript
addNode()
removeNode()
updateNode()

connectPorts()
disconnectPorts()

updateConfiguration()
updatePresentation()
updateEditorLayout()

registerComponent()
validateGraph()

applyPatch()
undo()
redo()

exportApplication()
importApplication()
```

Operations should support:

- Validation.
- Atomic changes.
- Undo and redo.
- Change history.
- Error reporting.
- Preview before applying AI-generated modifications.

Eventually expose these operations through a CLI and optionally MCP tools.

## 15. Recursive Composition

Support packaging a subgraph into a reusable composite component.

Example:

```text
Mortgage Calculator
    |
    +-- Property Price Input
    +-- Deposit Input
    +-- Interest Rate Input
    +-- Mortgage Calculation
    +-- Payment Chart
```

The entire graph can become:

```text
MortgageCalculatorComponent

Inputs:
  propertyPrice
  depositPercent
  interestRate
  termYears

Outputs:
  monthlyPayment
  totalInterest
  amortisationSchedule
```

It can then be reused inside a larger property research application.

Composite components should have encapsulated internal state, explicit public ports and versioned definitions.

The framework should prevent invalid recursive references.

This capability is a long-term architectural requirement, although full implementation may be deferred until after the MVP.

## 16. Proposed Technology Stack

Use the following as the initial stack, subject to technical validation.

| Layer | Technology |
|---|---|
| Language | TypeScript |
| Frontend | React |
| Build tooling | Vite |
| Graph editor | React Flow / XYFlow |
| Schema | JSON Schema + Zod |
| Reactive state | Zustand or a lightweight equivalent |
| Graph execution | Framework-independent TypeScript runtime |
| Layout | CSS Grid, Flexbox, Container Queries |
| UI components | shadcn/ui |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Persistence | IndexedDB + Dexie.js |
| Unit testing | Vitest |
| End-to-end testing | Playwright |
| Package management | pnpm |
| AI integration | Provider-independent adapter |
| Deployment | Static web application / GitHub Pages |
| Optional backend | Local or external service |

Avoid implementing a custom canvas engine from scratch unless existing solutions demonstrate a concrete limitation.

The graph specification, component contract, reactive runtime and adaptive projection engine are the primary areas of differentiation.

## 17. Suggested Repository Structure

```text
malleable/
├── apps/
│   └── studio/
│
├── packages/
│   ├── schema/
│   ├── graph-runtime/
│   ├── component-registry/
│   ├── authoring-api/
│   ├── graph-editor/
│   ├── layout-engine/
│   ├── renderer-react/
│   ├── storage/
│   └── components/
│       ├── inputs/
│       ├── presentation/
│       ├── logic/
│       ├── data/
│       └── media/
│
├── examples/
│   └── mortgage-calculator/
│
├── docs/
│   ├── architecture.md
│   ├── application-graph.md
│   ├── component-contract.md
│   ├── execution-model.md
│   ├── layout-engine.md
│   └── decisions/
│
├── tests/
├── pnpm-workspace.yaml
└── README.md
```

Keep package boundaries meaningful. Do not introduce separate packages solely for architectural appearance.

The graph runtime must be usable without React or the visual editor.

## 18. Development Roadmap

### Phase 1 — Application Foundation

- [ ] Define the application graph specification.
- [ ] Define component contracts.
- [ ] Implement the component registry.
- [ ] Implement typed ports.
- [ ] Implement graph validation.
- [ ] Implement graph CRUD operations.
- [ ] Implement JSON import and export.
- [ ] Implement unit tests.

### Phase 2 — Reactive Runtime

- [ ] Implement component execution.
- [ ] Implement reactive data propagation.
- [ ] Implement dependency tracking.
- [ ] Implement cycle detection.
- [ ] Implement runtime state.
- [ ] Implement basic execution inspection.
- [ ] Build and test the mortgage calculation component.

### Phase 3 — Visual Studio

- [ ] Integrate React Flow.
- [ ] Render interactive component nodes.
- [ ] Implement drag and drop.
- [ ] Implement typed port connections.
- [ ] Implement component configuration.
- [ ] Implement undo and redo.
- [ ] Implement Edit Mode.
- [ ] Implement basic Dev Mode inspection.

### Phase 4 — Display and Layout

- [ ] Implement graph projection.
- [ ] Implement visibility rules.
- [ ] Implement responsive layouts.
- [ ] Implement presentation groups.
- [ ] Implement layout overrides.
- [ ] Implement desktop and mobile previews.
- [ ] Implement Display Mode.
- [ ] Preserve runtime state across mode changes.

### Phase 5 — Component Development

- [ ] Implement component authoring tools.
- [ ] Implement component testing.
- [ ] Implement component versioning.
- [ ] Implement composite components.
- [ ] Implement secure artifact execution.

### Phase 6 — AI Authoring

- [ ] Implement LLM provider adapters.
- [ ] Expose structured graph operations as tools.
- [ ] Implement component discovery.
- [ ] Implement AI-generated graph patches.
- [ ] Implement patch previews and validation.
- [ ] Implement AI-assisted component generation.

## 19. MVP Acceptance Criteria

The MVP should be considered successful when:

1. A mortgage calculator can be constructed entirely from reusable components.
2. Input values propagate through explicit graph connections.
3. Connected outputs update automatically.
4. Users can add, remove, move and connect components visually.
5. Users can switch between Dev, Edit and Display Mode.
6. Application state survives mode changes.
7. Logic-only nodes are excluded from Display Mode.
8. Display Mode renders a usable desktop webpage.
9. The same application renders a usable mobile webpage.
10. The complete application can be exported as a JSON specification.
11. The exported specification can recreate the application using the same versioned component registry.
12. A second simple application can be created without changing the framework runtime.
13. The runtime can be tested independently of the UI.

AI integration is not required to prove the initial architecture.

## 20. Non-Goals

Do not initially build:

- A managed SaaS platform.
- User authentication infrastructure.
- Billing or subscriptions.
- A component marketplace.
- Real-time collaboration.
- Managed database hosting.
- Managed AI inference.
- A custom graphics rendering engine.
- Native mobile applications.
- Enterprise administration.
- Unrestricted arbitrary code execution.
- A complete general-purpose workflow orchestration platform.

Prioritise a small, reliable foundation over a feature-rich demonstration.

## 21. Engineering Instructions

Before implementation:

1. Review the proposed architecture and identify weaknesses.
2. Investigate whether existing libraries can provide parts of the reactive runtime or graph execution model.
3. Review the licences of selected dependencies.
4. Document major architectural decisions and alternatives.
5. Define the initial component and application specifications.
6. Establish clear boundaries between graph state, runtime state and presentation state.
7. Produce a minimal end-to-end implementation plan.

Do not blindly implement every proposed abstraction.

Avoid overengineering and premature generalisation.

Implement a vertical slice of the mortgage calculator first, proving that a graph can execute and render correctly before expanding the component library.

Use the smallest implementation that validates the core architectural principles.

## 22. Long-Term Success Metric

The value of Malleable should increase with every application built.

The first application may require significant foundation work.

Subsequent applications should become progressively easier to develop through reusable components, composite graphs and shared runtime capabilities.

The framework should ultimately make it possible to create and modify applications by combining existing capabilities instead of repeatedly generating new codebases.

**Build applications as composable graphs, not fixed pages.**

**Write capabilities once. Compose them everywhere.**