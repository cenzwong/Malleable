import { Handle, NodeResizer, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ComponentInstance, GraphSize, JsonValue } from "../graph/types";
import type { ComponentDefinition } from "../registry/types";
import type { RuntimeSnapshot } from "../runtime/types";
import { AmortisationTable } from "../ui/AmortisationTable";
import { BalanceChart } from "../ui/BalanceChart";
import { ComponentGlyph } from "../ui/ComponentGlyph";
import { readSchedule } from "../ui/data";
import { formatValue } from "../ui/format";
import { NumericInput } from "../ui/NumericInput";

export interface ComponentNodeData extends Record<string, unknown> {
  instance: ComponentInstance;
  definition: ComponentDefinition;
  runtime: RuntimeSnapshot;
  onInputChange: (nodeId: string, value: number) => void;
  onResize: (nodeId: string, size: GraphSize) => void;
}

export type ComponentFlowNode = Node<ComponentNodeData, "component">;

export function ComponentNode({ id, data, selected, width, height }: NodeProps<ComponentFlowNode>) {
  const { instance, definition, runtime } = data;
  const config = instance.config;
  const title = String(config.label ?? config.title ?? definition.name);
  const value = runtime.outputs[id]?.value;
  const nodeError = runtime.errors[id];
  const inputPorts = definition.inputs;
  const outputPorts = definition.outputs;
  const portRows = Math.max(inputPorts.length, outputPorts.length);
  const displaySchedule = readSchedule(runtime.outputs[id]?.schedule);

  return (
    <>
      {selected && (
        <NodeResizer
          minWidth={definition.presentation?.minWidth ?? 190}
          minHeight={72}
          maxWidth={definition.presentation?.maxWidth ?? 680}
          isVisible
          lineClassName="resize-line"
          handleClassName="resize-handle"
          onResizeEnd={(_, params) => data.onResize(id, { width: params.width, height: params.height })}
        />
      )}
      <article className={`component-node component-node--${definition.renderer} ${selected ? "is-selected" : ""} ${nodeError ? "has-error" : ""}`} style={{ width: width ?? undefined, minHeight: height ?? undefined }}>
        <header className="component-node-header">
          <ComponentGlyph kind={definition.renderer} className="component-glyph" />
          <div className="component-node-title-wrap">
            <strong className="component-node-title">{title}</strong>
            {definition.category === "logic" && <span className="node-category">Logic</span>}
          </div>
        </header>

        {definition.renderer === "number-input" && (
          <>
            <Handle type="source" position={Position.Right} id={outputPorts[0]?.id ?? "value"} className="node-handle" isConnectable />
            <div className={`node-number-control nodrag nopan ${config.format === "currency" ? "is-currency" : ""}`}>
              <NumericInput
                label={title}
                value={typeof value === "number" ? value : typeof config.value === "number" ? config.value : 0}
                onChange={(nextValue) => data.onInputChange(id, nextValue)}
                onMouseDown={(event) => event.stopPropagation()}
              />
              <span className="node-number-unit">
                {config.format === "currency" ? "$" : config.format === "percent" ? "%" : String(config.unit ?? "")}
              </span>
            </div>
            {nodeError && <p className="node-error-text">{nodeError}</p>}
          </>
        )}

        {definition.renderer === "calculation" && (
          <div className="logic-port-list">
            {Array.from({ length: portRows }, (_, index) => {
              const input = inputPorts[index];
              const output = outputPorts[index];
              const top = 62 + index * 30;
              return (
                <div className="logic-port-row" key={`${input?.id ?? ""}-${output?.id ?? ""}`}>
                  <span className="logic-port-label logic-port-label--input">
                    {input && <Handle type="target" position={Position.Left} id={input.id} className="node-handle" style={{ top }} isConnectable />}
                    {input?.name}
                  </span>
                  <span className="logic-port-label logic-port-label--output">
                    {output?.name}
                    {output && <Handle type="source" position={Position.Right} id={output.id} className="node-handle" style={{ top }} isConnectable />}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {definition.renderer === "metric" && (
          <>
            <Handle type="target" position={Position.Left} id={inputPorts[0]?.id ?? "value"} className="node-handle" isConnectable />
            <div className="node-metric-value">{formatValue(value, config)}</div>
          </>
        )}

        {definition.renderer === "balance-chart" && (
          <>
            <Handle type="target" position={Position.Left} id={inputPorts[0]?.id ?? "schedule"} className="node-handle" isConnectable />
            <BalanceChart rows={displaySchedule} compact />
          </>
        )}

        {definition.renderer === "amortisation-table" && (
          <>
            <Handle type="target" position={Position.Left} id={inputPorts[0]?.id ?? "schedule"} className="node-handle" isConnectable />
            <AmortisationTable rows={displaySchedule} compact />
          </>
        )}

        {definition.renderer === "markdown" && (
          <>
            {inputPorts[0] && <Handle type="target" position={Position.Left} id={inputPorts[0].id} className="node-handle" isConnectable />}
            <div className="node-markdown-preview">{String(runtime.outputs[id]?.content ?? config.template ?? "Write a short explanation.")}</div>
          </>
        )}

        {definition.renderer === "media" && (
          <MediaNodePreview config={config} definition={definition} />
        )}
      </article>
    </>
  );
}

function MediaNodePreview({ config, definition }: { config: Record<string, unknown>; definition: ComponentDefinition }) {
  const source = typeof config.source === "string" ? config.source : "";
  const title = String(config.title ?? definition.name);
  if (!source) return <p className="media-node-empty">Add a source in Properties.</p>;
  if (definition.type === "view.image") return <img className="media-node-image" src={source} alt={String(config.alt ?? title)} />;
  if (definition.type === "view.video") return <video className="media-node-video nodrag" src={source} controls preload="metadata" />;
  return <audio className="media-node-audio nodrag" src={source} controls preload="metadata" />;
}

export function runtimeValueForNode(value: unknown): JsonValue | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") return value;
  if (Array.isArray(value)) return value as JsonValue[];
  if (typeof value === "object") return value as { [key: string]: JsonValue };
  return undefined;
}
