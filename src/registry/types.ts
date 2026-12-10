import type { ZodType } from "zod";
import type { JsonSchema, JsonValue } from "../graph/types";

export interface NumericFormulaPort {
  id: string;
  name: string;
}

export interface NumericFormulaTestCase {
  inputs: Record<string, number>;
  expected: number;
}

export interface NumericFormulaSpec {
  type: string;
  version: string;
  name: string;
  expression: string;
  inputs: NumericFormulaPort[];
  output: NumericFormulaPort;
  testCases: NumericFormulaTestCase[];
}

export type ComponentCategory = "input" | "logic" | "presentation";
export type ComponentRenderer =
  | "number-input"
  | "calculation"
  | "metric"
  | "balance-chart"
  | "amortisation-table"
  | "markdown"
  | "media";

export interface PortDefinition {
  id: string;
  name: string;
  kind: "data" | "event";
  schema: JsonSchema;
  required?: boolean;
  defaultValue?: JsonValue;
}

export interface ComponentExecutionContext {
  nodeId: string;
  config: Record<string, unknown>;
  inputs: Record<string, JsonValue | undefined>;
  inputValue?: JsonValue;
}

export interface ComponentDefinition {
  type: string;
  version: string;
  name: string;
  category: ComponentCategory;
  inputs: PortDefinition[];
  outputs: PortDefinition[];
  configSchema: ZodType<unknown>;
  defaultConfig: Record<string, unknown>;
  implementation: string;
  renderer: ComponentRenderer;
  formulaSpec?: NumericFormulaSpec;
  presentation?: {
    visibleByDefault: boolean;
    minWidth?: number;
    preferredWidth?: number;
    maxWidth?: number;
  };
  execute(context: ComponentExecutionContext): Record<string, JsonValue>;
}
