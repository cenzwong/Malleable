export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export interface JsonSchema {
  type?: "string" | "number" | "integer" | "boolean" | "object" | "array" | "null";
  enum?: JsonValue[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  items?: JsonSchema;
}

export interface GraphPoint {
  x: number;
  y: number;
}

export interface GraphSize {
  width: number;
  height: number;
}

export interface PresentationHints {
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

export interface ComponentInstance {
  id: string;
  componentType: string;
  componentVersion: string;
  config: Record<string, unknown>;
}

export interface ComponentConnection {
  id: string;
  source: { nodeId: string; portId: string };
  target: { nodeId: string; portId: string };
  kind: "data" | "event";
}

export interface ApplicationGraph {
  id: string;
  name: string;
  description?: string;
  nodes: ComponentInstance[];
  connections: ComponentConnection[];
  editorLayout: {
    positions: Record<string, GraphPoint>;
    sizes: Record<string, GraphSize>;
  };
  presentation: {
    title: string;
    description?: string;
    nodes: Record<string, PresentationHints>;
    breakpoints: { mobile: number; desktop: number };
  };
}

export interface RuntimeCheckpoint {
  inputValues: Record<string, Record<string, JsonValue>>;
}

export interface ApplicationDocument {
  format: "malleable.application";
  schemaVersion: "1.0.0";
  graph: ApplicationGraph;
  runtimeState: RuntimeCheckpoint;
  formulaComponents?: import("../registry/types").NumericFormulaSpec[];
}
