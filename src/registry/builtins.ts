import { z } from "zod";
import type { JsonValue } from "../graph/types";
import { calculateMortgage } from "../runtime/mortgage";
import type { ComponentDefinition, ComponentExecutionContext, PortDefinition } from "./types";
import { ComponentRegistry } from "./registry";

const numberInputConfig = z.object({
  label: z.string().min(1),
  value: z.number().finite(),
  min: z.number().finite().optional(),
  max: z.number().finite().optional(),
  step: z.number().positive().optional(),
  format: z.enum(["number", "currency", "percent"]).default("number"),
  currency: z.string().length(3).default("USD"),
  unit: z.string().optional(),
}).strict();

const singleLabelConfig = z.object({ label: z.string().min(1) }).strict();
const metricConfig = z.object({
  title: z.string().min(1),
  format: z.enum(["number", "currency", "percent"]).default("currency"),
  currency: z.string().length(3).default("USD"),
}).strict();
const titledConfig = z.object({ title: z.string().min(1) }).strict();
const markdownConfig = z.object({ title: z.string().min(1), template: z.string() }).strict();
const mediaConfig = z.object({ title: z.string().min(1), source: z.string(), alt: z.string().optional() }).strict();

const numberPort = (id: string, name: string, required = true): PortDefinition => ({
  id,
  name,
  kind: "data",
  schema: { type: "number" },
  required,
});

const stringPort = (id: string, name: string): PortDefinition => ({
  id,
  name,
  kind: "data",
  schema: { type: "string" },
});

const schedulePort = (id: string, name: string): PortDefinition => ({
  id,
  name,
  kind: "data",
  schema: { type: "array", items: { type: "object" } },
  required: true,
});

function requiredNumber(context: ComponentExecutionContext, id: string): number {
  const value = context.inputs[id];
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Input ${id} must be a finite number.`);
  return value;
}

function requiredValue(context: ComponentExecutionContext, id: string): JsonValue {
  const value = context.inputs[id];
  if (value === undefined) throw new Error(`Input ${id} is required.`);
  return value;
}

const definitions: ComponentDefinition[] = [
  {
    type: "input.number",
    version: "1.0.0",
    name: "Number input",
    category: "input",
    inputs: [],
    outputs: [numberPort("value", "Value", false)],
    configSchema: numberInputConfig,
    defaultConfig: { label: "Number", value: 0, min: 0, max: 1000, step: 1, format: "number", currency: "USD" },
    implementation: "builtin:number-input",
    renderer: "number-input",
    presentation: { visibleByDefault: true, minWidth: 210, preferredWidth: 260, maxWidth: 420 },
    execute: (context) => {
      const value = context.inputValue ?? context.config.value;
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Input value must be a finite number.");
      return { value };
    },
  },
  {
    type: "logic.mortgage",
    version: "1.0.0",
    name: "Mortgage calculation",
    category: "logic",
    inputs: [
      numberPort("propertyPrice", "Property price"),
      numberPort("depositPercent", "Deposit percentage"),
      numberPort("annualInterestRate", "Annual interest rate"),
      numberPort("termYears", "Term in years"),
    ],
    outputs: [
      numberPort("loanPrincipal", "Loan principal", false),
      numberPort("monthlyPayment", "Monthly payment", false),
      numberPort("totalInterest", "Total interest", false),
      numberPort("totalRepayment", "Total repayment", false),
      schedulePort("amortisationSchedule", "Amortisation schedule"),
    ],
    configSchema: singleLabelConfig,
    defaultConfig: { label: "Mortgage calculation" },
    implementation: "builtin:mortgage-calculation",
    renderer: "calculation",
    presentation: { visibleByDefault: false, minWidth: 250, preferredWidth: 270, maxWidth: 330 },
    execute: (context) => calculateMortgage({
      propertyPrice: requiredNumber(context, "propertyPrice"),
      depositPercent: requiredNumber(context, "depositPercent"),
      annualInterestRate: requiredNumber(context, "annualInterestRate"),
      termYears: requiredNumber(context, "termYears"),
    }) as unknown as Record<string, JsonValue>,
  },
  {
    type: "logic.multiply",
    version: "1.0.0",
    name: "Multiply values",
    category: "logic",
    inputs: [numberPort("left", "Left value"), numberPort("right", "Right value")],
    outputs: [numberPort("product", "Product", false)],
    configSchema: singleLabelConfig,
    defaultConfig: { label: "Multiply values" },
    implementation: "builtin:multiply",
    renderer: "calculation",
    presentation: { visibleByDefault: false, minWidth: 230, preferredWidth: 250, maxWidth: 310 },
    execute: (context) => ({ product: requiredNumber(context, "left") * requiredNumber(context, "right") }),
  },
  {
    type: "view.metric",
    version: "1.0.0",
    name: "Payment card",
    category: "presentation",
    inputs: [numberPort("value", "Value")],
    outputs: [numberPort("value", "Value", false)],
    configSchema: metricConfig,
    defaultConfig: { title: "Value", format: "currency", currency: "USD" },
    implementation: "builtin:metric",
    renderer: "metric",
    presentation: { visibleByDefault: true, minWidth: 200, preferredWidth: 260, maxWidth: 480 },
    execute: (context) => ({ value: requiredValue(context, "value") }),
  },
  {
    type: "view.balance-chart",
    version: "1.0.0",
    name: "Balance chart",
    category: "presentation",
    inputs: [schedulePort("schedule", "Amortisation schedule")],
    outputs: [schedulePort("schedule", "Amortisation schedule")],
    configSchema: titledConfig,
    defaultConfig: { title: "Balance over time" },
    implementation: "builtin:balance-chart",
    renderer: "balance-chart",
    presentation: { visibleByDefault: true, minWidth: 320, preferredWidth: 720, maxWidth: 1200 },
    execute: (context) => ({ schedule: requiredValue(context, "schedule") }),
  },
  {
    type: "view.amortisation-table",
    version: "1.0.0",
    name: "Amortisation table",
    category: "presentation",
    inputs: [schedulePort("schedule", "Amortisation schedule")],
    outputs: [schedulePort("schedule", "Amortisation schedule")],
    configSchema: titledConfig,
    defaultConfig: { title: "Amortisation schedule" },
    implementation: "builtin:amortisation-table",
    renderer: "amortisation-table",
    presentation: { visibleByDefault: true, minWidth: 320, preferredWidth: 900, maxWidth: 1200 },
    execute: (context) => ({ schedule: requiredValue(context, "schedule") }),
  },
  {
    type: "view.markdown",
    version: "1.0.0",
    name: "Markdown",
    category: "presentation",
    inputs: [numberPort("value", "Value", false)],
    outputs: [stringPort("content", "Rendered content")],
    configSchema: markdownConfig,
    defaultConfig: { title: "Explanation", template: "Value: {{value}}" },
    implementation: "builtin:markdown-template",
    renderer: "markdown",
    presentation: { visibleByDefault: true, minWidth: 240, preferredWidth: 720, maxWidth: 1200 },
    execute: (context) => {
      const value = context.inputs.value;
      if (value !== undefined && typeof value !== "number") throw new Error("Markdown value must be numeric.");
      const formatted = typeof value === "number"
        ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value)
        : "—";
      return { content: String(context.config.template).replaceAll("{{value}}", formatted) };
    },
  },
  ...(["image", "video", "audio"] as const).map<ComponentDefinition>((mediaType) => ({
    type: `view.${mediaType}`,
    version: "1.0.0",
    name: mediaType === "image" ? "Image" : mediaType === "video" ? "Video" : "Audio",
    category: "presentation",
    inputs: [],
    outputs: [],
    configSchema: mediaConfig,
    defaultConfig: { title: mediaType[0]!.toUpperCase() + mediaType.slice(1), source: "", alt: "" },
    implementation: `builtin:${mediaType}`,
    renderer: "media",
    presentation: { visibleByDefault: true, minWidth: 240, preferredWidth: 720, maxWidth: 1200 },
    execute: () => ({}),
  })),
];

export function createComponentRegistry(): ComponentRegistry {
  const registry = new ComponentRegistry();
  for (const definition of definitions) registry.register(definition);
  return registry;
}
