import { useEffect, useState } from "react";
import type { ApplicationGraph, JsonValue } from "../graph/types";
import { disconnectPorts, updateConfiguration, updatePresentation } from "../graph/authoring";
import type { ComponentRegistry } from "../registry/registry";
import type { ComponentDefinition, PortDefinition } from "../registry/types";
import type { RuntimeSnapshot } from "../runtime/types";
import { ComponentGlyph } from "../ui/ComponentGlyph";
import { formatValue } from "../ui/format";

type InspectorMode = "edit" | "dev";
type DevTab = "Ports" | "Config" | "Output";

interface InspectorPanelProps {
  mode: InspectorMode;
  graph: ApplicationGraph;
  registry: ComponentRegistry;
  runtime: RuntimeSnapshot;
  selectedNodeId?: string;
  selectedEdgeId?: string;
  onCommitGraph: (graph: ApplicationGraph) => void;
  onDuplicate: (nodeId: string) => void;
  onRemove: (nodeId: string) => void;
  onDisconnect: (edgeId: string) => void;
}

export function InspectorPanel(props: InspectorPanelProps) {
  const {
    mode, graph, registry, runtime, selectedNodeId, selectedEdgeId,
    onCommitGraph, onDuplicate, onRemove, onDisconnect,
  } = props;
  const [devTab, setDevTab] = useState<DevTab>("Ports");
  const [error, setError] = useState<string>();
  useEffect(() => { setDevTab("Ports"); setError(undefined); }, [selectedNodeId, selectedEdgeId, mode]);

  const edge = selectedEdgeId ? graph.connections.find((item) => item.id === selectedEdgeId) : undefined;
  if (edge) {
    const source = graph.nodes.find((node) => node.id === edge.source.nodeId);
    const target = graph.nodes.find((node) => node.id === edge.target.nodeId);
    const sourceDefinition = source && registry.get(source.componentType, source.componentVersion);
    const targetDefinition = target && registry.get(target.componentType, target.componentVersion);
    const sourceName = source && String(source.config.label ?? source.config.title ?? sourceDefinition?.name ?? source.id);
    const targetName = target && String(target.config.label ?? target.config.title ?? targetDefinition?.name ?? target.id);
    return (
      <aside className="inspector-panel" aria-label="Connection properties">
        <h2>Connection</h2>
        <div className="connection-detail"><strong>{sourceName}</strong><span>{edge.source.portId}</span></div>
        <div className="connection-arrow" aria-hidden="true">↓</div>
        <div className="connection-detail"><strong>{targetName}</strong><span>{edge.target.portId}</span></div>
        <button className="danger-button inspector-remove" type="button" onClick={() => onDisconnect(edge.id)}>Disconnect</button>
      </aside>
    );
  }

  const instance = selectedNodeId ? graph.nodes.find((node) => node.id === selectedNodeId) : undefined;
  const definition = instance ? registry.get(instance.componentType, instance.componentVersion) : undefined;
  if (!instance || !definition) {
    return (
      <aside className="inspector-panel" aria-label={mode === "dev" ? "Component inspection" : "Component properties"}>
        <h2>{mode === "dev" ? "Component" : "Properties"}</h2>
        <div className="inspector-empty"><span className="inspector-empty-mark">⌖</span><p>Select a component on the canvas to inspect it.</p></div>
      </aside>
    );
  }

  const title = String(instance.config.label ?? instance.config.title ?? definition.name);
  const inputValue = (patch: Record<string, unknown>) => {
    try {
      onCommitGraph(updateConfiguration(graph, registry, instance.id, patch));
      setError(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Configuration is invalid.");
    }
  };
  const presentationValue = (patch: Parameters<typeof updatePresentation>[2]) => {
    try {
      onCommitGraph(updatePresentation(graph, instance.id, patch));
      setError(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Presentation settings are invalid.");
    }
  };

  return (
    <aside className={`inspector-panel inspector-panel--${mode}`} aria-label={mode === "dev" ? "Component inspection" : "Component properties"}>
      <h2>{mode === "dev" ? "Component" : "Properties"}</h2>
      <div className="inspector-component-title">
        <ComponentGlyph kind={definition.renderer} className="component-glyph" />
        <strong>{title}</strong>
      </div>
      {mode === "dev" ? (
        <>
          <div className="inspector-tabs" role="tablist" aria-label="Component inspection tabs">
            {(["Ports", "Config", "Output"] as const).map((tab) => (
              <button key={tab} type="button" role="tab" aria-selected={devTab === tab} onClick={() => setDevTab(tab)}>{tab}</button>
            ))}
          </div>
          {devTab === "Ports" && <PortsInspector graph={graph} instanceId={instance.id} definition={definition} runtime={runtime} />}
          {devTab === "Config" && <pre className="inspector-json">{JSON.stringify(instance.config, null, 2)}</pre>}
          {devTab === "Output" && (
            <div className="inspector-output">
              <div className="output-state">State <strong>{runtime.statuses[instance.id] ?? "Pending"}</strong></div>
              {runtime.errors[instance.id] && <p className="runtime-output-error">{runtime.errors[instance.id]}</p>}
              <pre className="inspector-json">{JSON.stringify(runtime.outputs[instance.id] ?? {}, null, 2)}</pre>
            </div>
          )}
        </>
      ) : (
        <>
          <ConfigEditor definition={definition} config={instance.config} onCommit={inputValue} />
          <div className="inspector-divider" />
          <h3 className="inspector-section-title">Presentation</h3>
          <PresentationEditor graph={graph} instanceId={instance.id} definition={definition} onCommit={presentationValue} />
          <div className="inspector-actions">
            <button className="secondary-button" type="button" onClick={() => onDuplicate(instance.id)}>Duplicate</button>
            <button className="danger-button" type="button" onClick={() => onRemove(instance.id)}>Remove</button>
          </div>
        </>
      )}
      {error && <p className="inspector-error" role="alert">{error}</p>}
    </aside>
  );
}

function ConfigEditor({
  definition,
  config,
  onCommit,
}: {
  definition: ComponentDefinition;
  config: Record<string, unknown>;
  onCommit: (patch: Record<string, unknown>) => void;
}) {
  const field = (name: string, label: string, inputType: "text" | "number" = "text", extra?: Record<string, unknown>) => (
    <UncontrolledField key={`${definition.type}-${name}`} label={label} value={config[name] as string | number | undefined} type={inputType} onCommit={(value) => onCommit({ [name]: value })} {...extra} />
  );
  return (
    <div className="config-editor">
      {definition.renderer === "number-input" && (
        <>
          {field("label", "Label")}
          {field("value", "Default value", "number")}
          <div className="field-pair">{field("min", "Minimum", "number")}{field("max", "Maximum", "number")}</div>
          <div className="field-pair">{field("step", "Step", "number")}{field("unit", "Unit")}</div>
          <SelectField label="Format" value={String(config.format ?? "number")} options={["number", "currency", "percent"]} onChange={(value) => onCommit({ format: value })} />
          {config.format === "currency" && field("currency", "Currency")}
        </>
      )}
      {definition.renderer === "calculation" && field("label", "Label")}
      {definition.renderer === "metric" && (
        <>
          {field("title", "Title")}
          <SelectField label="Format" value={String(config.format ?? "currency")} options={["number", "currency", "percent"]} onChange={(value) => onCommit({ format: value })} />
          {config.format === "currency" && field("currency", "Currency")}
        </>
      )}
      {(definition.renderer === "balance-chart" || definition.renderer === "amortisation-table") && field("title", "Title")}
      {definition.renderer === "markdown" && (
        <>
          {field("title", "Title")}
          <label className="inspector-field">
            <span>Markdown</span>
            <textarea defaultValue={String(config.template ?? "")} rows={6} onBlur={(event) => onCommit({ template: event.currentTarget.value })} />
            <small>Use {"{{value}}"} to insert the connected numeric output.</small>
          </label>
        </>
      )}
      {definition.renderer === "media" && (
        <>
          {field("title", "Title")}
          {field("source", "Media URL")}
          {definition.type === "view.image" && field("alt", "Alternative text")}
        </>
      )}
    </div>
  );
}

function PresentationEditor({
  graph,
  instanceId,
  definition,
  onCommit,
}: {
  graph: ApplicationGraph;
  instanceId: string;
  definition: ComponentDefinition;
  onCommit: (patch: { visible?: boolean; group?: string; order?: number; preferredWidth?: number }) => void;
}) {
  const hints = graph.presentation.nodes[instanceId] ?? {};
  return (
    <div className="presentation-editor">
      <label className="inspector-field">
        <span>Group</span>
        <input key={`${instanceId}-group`} type="text" defaultValue={hints.group ?? "Components"} onBlur={(event) => onCommit({ group: event.currentTarget.value })} />
      </label>
      <label className="inspector-field">
        <span>Order</span>
        <input key={`${instanceId}-order`} type="number" defaultValue={hints.order ?? 0} onBlur={(event) => onCommit({ order: Number(event.currentTarget.value) })} />
      </label>
      <label className="inspector-field inspector-field--toggle">
        <span>Visible</span>
        <input type="checkbox" checked={hints.visible ?? definition.category !== "logic"} onChange={(event) => onCommit({ visible: event.currentTarget.checked })} />
      </label>
      <label className="inspector-field">
        <span>Preferred width</span>
        <input key={`${instanceId}-width`} type="number" min={160} step={40} defaultValue={hints.preferredWidth ?? definition.presentation?.preferredWidth ?? 320} onBlur={(event) => onCommit({ preferredWidth: Number(event.currentTarget.value) })} />
      </label>
    </div>
  );
}

function UncontrolledField({
  label,
  value,
  type = "text",
  min,
  max,
  step,
  onCommit,
}: {
  label: string;
  value?: string | number;
  type?: "text" | "number";
  min?: number;
  max?: number;
  step?: number;
  onCommit: (value: string | number) => void;
}) {
  return (
    <label className="inspector-field">
      <span>{label}</span>
      <input
        type={type}
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        onBlur={(event) => {
          const raw = event.currentTarget.value;
          onCommit(type === "number" ? Number(raw) : raw);
        }}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="inspector-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {options.map((option) => <option key={option} value={option}>{option[0]!.toUpperCase() + option.slice(1)}</option>)}
      </select>
    </label>
  );
}

function PortsInspector({
  graph,
  instanceId,
  definition,
  runtime,
}: {
  graph: ApplicationGraph;
  instanceId: string;
  definition: ComponentDefinition;
  runtime: RuntimeSnapshot;
}) {
  return (
    <div className="ports-inspector">
      <PortTable direction="Inputs" ports={definition.inputs} graph={graph} instanceId={instanceId} runtime={runtime} />
      <PortTable direction="Outputs" ports={definition.outputs} graph={graph} instanceId={instanceId} runtime={runtime} />
    </div>
  );
}

function PortTable({
  direction,
  ports,
  graph,
  instanceId,
  runtime,
}: {
  direction: string;
  ports: PortDefinition[];
  graph: ApplicationGraph;
  instanceId: string;
  runtime: RuntimeSnapshot;
}) {
  return (
    <section className="port-table-section">
      <h3>{direction} ({ports.length})</h3>
      <table className="port-table">
        <thead><tr><th>Port</th><th>Type</th><th>Value</th></tr></thead>
        <tbody>
          {ports.map((port) => {
            const value = direction === "Inputs"
              ? connectedInputValue(graph, instanceId, port.id, runtime)
              : runtime.outputs[instanceId]?.[port.id];
            return <tr key={port.id}><td>{port.id}</td><td>{port.schema.type ?? "any"}</td><td className="port-current-value">{value === undefined ? "" : compactValue(value)}</td></tr>;
          })}
        </tbody>
      </table>
    </section>
  );
}

function connectedInputValue(graph: ApplicationGraph, nodeId: string, portId: string, runtime: RuntimeSnapshot): JsonValue | undefined {
  const connection = graph.connections.find((edge) => edge.target.nodeId === nodeId && edge.target.portId === portId);
  return connection ? runtime.outputs[connection.source.nodeId]?.[connection.source.portId] : undefined;
}

function compactValue(value: JsonValue): string {
  if (typeof value === "number") return formatValue(value, { format: "number" });
  const json = JSON.stringify(value);
  return json.length > 28 ? `${json.slice(0, 25)}…` : json;
}
