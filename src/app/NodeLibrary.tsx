import type { ComponentRegistry } from "../registry/registry";
import type { ComponentDefinition } from "../registry/types";
import { ComponentGlyph } from "../ui/ComponentGlyph";

const order = [
  "input.number",
  "logic.mortgage",
  "logic.multiply",
  "view.metric",
  "view.balance-chart",
  "view.amortisation-table",
  "view.markdown",
  "view.image",
  "view.video",
  "view.audio",
];

export function NodeLibrary({ registry, onAdd }: { registry: ComponentRegistry; onAdd: (componentType: string) => void }) {
  const definitions = [...registry.listLatest()].sort((left, right) => {
    const leftOrder = order.indexOf(left.type);
    const rightOrder = order.indexOf(right.type);
    return (leftOrder < 0 ? order.length : leftOrder) - (rightOrder < 0 ? order.length : rightOrder) || left.name.localeCompare(right.name);
  });
  return (
    <aside className="component-library" aria-label="Component library">
      <h2>Components</h2>
      <div className="component-library-list">
        {definitions.map((definition) => <LibraryItem key={`${definition.type}@${definition.version}`} definition={definition} onAdd={onAdd} />)}
      </div>
      <p className="library-hint">Select a component to add it to the graph.</p>
    </aside>
  );
}

function LibraryItem({ definition, onAdd }: { definition: ComponentDefinition; onAdd: (componentType: string) => void }) {
  return (
    <button className="library-item" type="button" onClick={() => onAdd(definition.type)}>
      <ComponentGlyph kind={definition.renderer} className="component-glyph" />
      <span>{definition.name}</span>
    </button>
  );
}
