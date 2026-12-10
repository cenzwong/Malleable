import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { ApplicationGraph, JsonValue } from "../graph/types";
import type { ComponentRegistry } from "../registry/registry";
import type { ComponentDefinition } from "../registry/types";
import type { RuntimeSnapshot } from "../runtime/types";
import { AmortisationTable } from "../ui/AmortisationTable";
import { BalanceChart } from "../ui/BalanceChart";
import { MarkdownBlock } from "../ui/markdown";
import { formatValue } from "../ui/format";
import { NumericInput } from "../ui/NumericInput";
import { readSchedule } from "../ui/data";
import { projectGraph, type ProjectedGroup, type ProjectedNode } from "../layout/projection";

interface DisplayRendererProps {
  graph: ApplicationGraph;
  runtime: RuntimeSnapshot;
  registry: ComponentRegistry;
  onInputChange: (nodeId: string, value: number) => void;
}

export function DisplayRenderer({ graph, runtime, registry, onInputChange }: DisplayRendererProps) {
  const pageRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(() => typeof window === "undefined" ? 1280 : window.innerWidth);
  useEffect(() => {
    const element = pageRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (nextWidth) setWidth(nextWidth);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const projection = useMemo(() => projectGraph(graph, registry, width), [graph, registry, width]);

  return (
    <main className={`display-page display-page--${projection.viewport}`} ref={pageRef}>
      <header className="display-intro">
        <h1>{projection.title}</h1>
        {projection.description && <p>{projection.description}</p>}
      </header>
      <div className="display-groups">
        {projection.groups.map((group) => (
          <DisplayGroup key={group.id} group={group} graph={graph} runtime={runtime} onInputChange={onInputChange} />
        ))}
      </div>
    </main>
  );
}

function DisplayGroup({
  group,
  graph,
  runtime,
  onInputChange,
}: {
  group: ProjectedGroup;
  graph: ApplicationGraph;
  runtime: RuntimeSnapshot;
  onInputChange: (nodeId: string, value: number) => void;
}) {
  const allInputs = group.nodes.every((node) => node.definition.category === "input");
  const allMetrics = group.nodes.every((node) => node.definition.renderer === "metric");
  const kind = allInputs ? "inputs" : allMetrics ? "metrics" : "content";
  const hasNamedGroup = kind === "content" && group.nodes.length > 1;
  return (
    <section className={`display-group display-group--${kind}`} data-group={group.id}>
      {hasNamedGroup && <h2 className="display-group-title">{group.label}</h2>}
      <div className="display-group-content">
        {group.nodes.map((node, index) => (
          <DisplayComponent
            key={node.instanceId}
            projected={node}
            graph={graph}
            runtime={runtime}
            order={index}
            onInputChange={onInputChange}
          />
        ))}
      </div>
    </section>
  );
}

function DisplayComponent({
  projected,
  graph,
  runtime,
  order,
  onInputChange,
}: {
  projected: ProjectedNode;
  graph: ApplicationGraph;
  runtime: RuntimeSnapshot;
  order: number;
  onInputChange: (nodeId: string, value: number) => void;
}) {
  const instance = graph.nodes.find((node) => node.id === projected.instanceId)!;
  const { definition } = projected;
  const config = instance.config;
  const nodeRuntime = runtime.outputs[instance.id] ?? {};
  const title = String(config.title ?? config.label ?? definition.name);
  const preferredWidth = projected.presentation.preferredWidth;
  const style = preferredWidth ? { "--preferred-width": `${preferredWidth}px` } as CSSProperties : undefined;

  if (definition.renderer === "number-input") {
    return <NumberField nodeId={instance.id} config={config} value={nodeRuntime.value} onChange={onInputChange} />;
  }

  if (definition.renderer === "metric") {
    const value = nodeRuntime.value;
    return (
      <div className={order === 0 ? "display-metric display-metric--primary" : "display-metric"} style={style}>
        <div className="display-metric-label">{title}</div>
        <div className="display-metric-value">{formatValue(value, config)}</div>
      </div>
    );
  }

  if (definition.renderer === "balance-chart") {
    return (
      <section className="display-component display-component--chart" style={style}>
        <h2>{title}</h2>
        <BalanceChart rows={readSchedule(nodeRuntime.schedule)} />
      </section>
    );
  }

  if (definition.renderer === "amortisation-table") {
    return (
      <section className="display-component display-component--table" style={style}>
        <h2>{title}</h2>
        <AmortisationTable rows={readSchedule(nodeRuntime.schedule)} />
      </section>
    );
  }

  if (definition.renderer === "markdown") {
    const content = String(nodeRuntime.content ?? config.template ?? "");
    return <section className="display-component display-component--markdown" style={style}><MarkdownBlock source={content} /></section>;
  }

  return <MediaDisplay definition={definition} config={config} style={style} />;
}

function NumberField({
  nodeId,
  config,
  value,
  onChange,
}: {
  nodeId: string;
  config: Record<string, unknown>;
  value: JsonValue | undefined;
  onChange: (nodeId: string, value: number) => void;
}) {
  const label = String(config.label ?? "Value");
  const format = config.format === "currency" || config.format === "percent" ? config.format : "number";
  const unit = format === "currency" ? "$" : format === "percent" ? "%" : String(config.unit ?? "");
  const numericValue = typeof value === "number" ? value : typeof config.value === "number" ? config.value : 0;
  return (
    <label className="display-number-field">
      <span className="display-number-label">{label}</span>
      <span className="display-number-control">
        {format === "currency" && <span className="input-prefix" aria-hidden="true">$</span>}
        <NumericInput label={label} value={numericValue} onChange={(nextValue) => onChange(nodeId, nextValue)} />
        {unit && unit !== "$" && <span className="input-suffix" aria-hidden="true">{unit}</span>}
      </span>
    </label>
  );
}

function MediaDisplay({
  definition,
  config,
  style,
}: {
  definition: ComponentDefinition;
  config: Record<string, unknown>;
  style?: CSSProperties;
}) {
  const source = typeof config.source === "string" ? config.source : "";
  const title = String(config.title ?? definition.name);
  if (!source) {
    return <section className="display-component display-media-placeholder" style={style}><h2>{title}</h2><p>Add a source in Edit Mode.</p></section>;
  }
  if (definition.type === "view.image") {
    return <figure className="display-media" style={style}><img src={source} alt={String(config.alt ?? title)} /><figcaption>{title}</figcaption></figure>;
  }
  if (definition.type === "view.video") {
    return <figure className="display-media" style={style}><video src={source} controls preload="metadata" /><figcaption>{title}</figcaption></figure>;
  }
  return <figure className="display-media display-media--audio" style={style}><figcaption>{title}</figcaption><audio src={source} controls preload="metadata" /></figure>;
}
