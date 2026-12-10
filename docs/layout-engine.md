# Presentation layout

## Inputs and boundaries

The presentation projection reads the application graph's component type and presentation metadata plus the available container width. It does not read React Flow node objects or `editorLayout.positions`.

The projection:

1. Resolves node definitions from the registry.
2. Omits processing-only nodes and nodes marked invisible.
3. Places remaining nodes in deterministic `(group, order, id)` order.
4. Applies presentation width limits and explicit group names.
5. Emits responsive semantic regions consumed by the React renderer.

## Responsive rules

- Desktop uses CSS Grid with a bounded content width, multi-column input and summary regions, a full-width chart, and a readable table.
- Mobile uses a single vertical reading order; inputs and results can form a compact two-column pair, while chart and table occupy the available width. The document scrolls normally.
- A narrow table may scroll inside its own labelled region. The application page itself must not gain horizontal scrolling.
- Canvas coordinates are never used as visual reading order. User presentation overrides can set group, order, visibility and width constraints without changing component logic or runtime state.

The mortgage example groups editable assumptions, summary values, balance chart, schedule and explanation. The monthly-budget example uses the same projection with fewer visible components.
