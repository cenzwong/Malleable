import { z } from "zod";
import { numericFormulaSpecSchema } from "../registry/formula";

const pointSchema = z.object({ x: z.number().finite(), y: z.number().finite() });
const sizeSchema = z.object({ width: z.number().positive(), height: z.number().positive() });

const presentationHintsSchema = z.object({
  visible: z.boolean().optional(),
  group: z.string().optional(),
  order: z.number().finite().optional(),
  priority: z.number().finite().optional(),
  minWidth: z.number().positive().optional(),
  preferredWidth: z.number().positive().optional(),
  maxWidth: z.number().positive().optional(),
  aspectRatio: z.number().positive().optional(),
  columnSpan: z.number().int().positive().optional(),
  collapsible: z.boolean().optional(),
});

const graphSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  nodes: z.array(z.object({
    id: z.string().min(1),
    componentType: z.string().min(1),
    componentVersion: z.string().min(1),
    config: z.record(z.string(), z.unknown()),
  })),
  connections: z.array(z.object({
    id: z.string().min(1),
    source: z.object({ nodeId: z.string().min(1), portId: z.string().min(1) }),
    target: z.object({ nodeId: z.string().min(1), portId: z.string().min(1) }),
    kind: z.enum(["data", "event"]),
  })),
  editorLayout: z.object({
    positions: z.record(z.string(), pointSchema),
    sizes: z.record(z.string(), sizeSchema),
  }),
  presentation: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    nodes: z.record(z.string(), presentationHintsSchema),
    breakpoints: z.object({ mobile: z.number().positive(), desktop: z.number().positive() }),
  }),
});

export const applicationDocumentSchema = z.object({
  format: z.literal("malleable.application"),
  schemaVersion: z.literal("1.0.0"),
  graph: graphSchema,
  runtimeState: z.object({
    inputValues: z.record(z.string(), z.record(z.string(), z.unknown())),
  }),
  formulaComponents: z.array(numericFormulaSpecSchema).optional(),
});
