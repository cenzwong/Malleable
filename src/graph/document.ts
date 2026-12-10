import type { ApplicationDocument, ApplicationGraph, RuntimeCheckpoint } from "./types";
import { applicationDocumentSchema } from "./schema";
import { validateGraph } from "./validation";
import { registerNumericFormula } from "../registry/formula";
import { ComponentRegistry } from "../registry/registry";

export function createApplicationDocument(
  graph: ApplicationGraph,
  runtimeState: RuntimeCheckpoint,
  registry?: ComponentRegistry,
): ApplicationDocument {
  const formulaComponents = registry
    ? [...new Map(graph.nodes.flatMap((node) => {
      const spec = registry.get(node.componentType, node.componentVersion)?.formulaSpec;
      return spec ? [[`${spec.type}@${spec.version}`, structuredClone(spec)] as const] : [];
    })).values()]
    : undefined;
  return {
    format: "malleable.application",
    schemaVersion: "1.0.0",
    graph: structuredClone(graph),
    runtimeState: structuredClone(runtimeState),
    ...(formulaComponents && formulaComponents.length > 0 ? { formulaComponents } : {}),
  };
}

export function serializeApplicationDocument(document: ApplicationDocument): string {
  return JSON.stringify(document, null, 2);
}

export function parseApplicationDocument(text: string, registry: ComponentRegistry): ApplicationDocument {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }
  const parsed = applicationDocumentSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid Malleable application: ${parsed.error.issues[0]?.message ?? "document does not match the schema"}.`);
  }
  const document = parsed.data as ApplicationDocument;
  const candidateRegistry = new ComponentRegistry();
  for (const definition of registry.list()) candidateRegistry.register(definition);
  for (const formula of document.formulaComponents ?? []) registerNumericFormula(candidateRegistry, formula);
  const issue = validateGraph(document.graph, candidateRegistry).find((entry) => entry.severity === "error");
  if (issue) throw new Error(`Invalid application graph: ${issue.message}`);
  for (const formula of document.formulaComponents ?? []) registerNumericFormula(registry, formula);
  return document;
}
