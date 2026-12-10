import type { ApplicationGraph } from "../graph/types";
import type { ComponentRegistry } from "../registry/registry";
import type { RuntimeSnapshot } from "../runtime/types";

export function RuntimePanel({ graph, registry, runtime, onNewFormula }: { graph: ApplicationGraph; registry: ComponentRegistry; runtime: RuntimeSnapshot; onNewFormula: () => void }) {
  const hasErrors = Object.keys(runtime.errors).length > 0;
  return (
    <aside className="runtime-panel" aria-label="Runtime inspection">
      <div className="runtime-panel-heading"><h2>Runtime</h2><button className="secondary-button" type="button" onClick={onNewFormula}>New formula</button></div>
      <dl className="runtime-stats">
        <div><dt>Status</dt><dd className={hasErrors ? "runtime-state runtime-state--error" : "runtime-state"}>{hasErrors ? "Errors" : "Ready"}</dd></div>
        <div><dt>Components</dt><dd>{graph.nodes.length}</dd></div>
        <div><dt>Connections</dt><dd>{graph.connections.length}</dd></div>
        <div><dt>Execution</dt><dd>On input change</dd></div>
      </dl>
      <div className="runtime-order">
        <h3>Execution order</h3>
        <ol>
          {runtime.executionOrder.map((id, index) => {
            const node = graph.nodes.find((candidate) => candidate.id === id);
            const definition = node && registry.get(node.componentType, node.componentVersion);
            const label = String(node?.config.label ?? node?.config.title ?? definition?.name ?? id);
            return (
              <li key={id} className={runtime.statuses[id] === "error" ? "runtime-order-item is-error" : "runtime-order-item"}>
                <span className="execution-step">{index + 1}</span>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
      {hasErrors && <div className="runtime-panel-errors">{Object.entries(runtime.errors).map(([id, message]) => <p key={id}>{message}</p>)}</div>}
    </aside>
  );
}
