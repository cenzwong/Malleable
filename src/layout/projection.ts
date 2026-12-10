import type { ApplicationGraph, PresentationHints } from "../graph/types";
import type { ComponentRegistry } from "../registry/registry";
import type { ComponentDefinition } from "../registry/types";

export interface ProjectedNode {
  instanceId: string;
  definition: ComponentDefinition;
  presentation: PresentationHints;
}

export interface ProjectedGroup {
  id: string;
  label: string;
  nodes: ProjectedNode[];
  firstOrder: number;
}

export interface PresentationProjection {
  title: string;
  description?: string;
  viewport: "mobile" | "desktop";
  groups: ProjectedGroup[];
}

export function projectGraph(
  graph: ApplicationGraph,
  registry: ComponentRegistry,
  availableWidth: number,
): PresentationProjection {
  const grouped = new Map<string, ProjectedGroup>();
  const orderedNodes = [...graph.nodes].sort((left, right) => {
    const leftOrder = graph.presentation.nodes[left.id]?.order ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = graph.presentation.nodes[right.id]?.order ?? Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder || left.id.localeCompare(right.id);
  });

  for (const instance of orderedNodes) {
    const definition = registry.require(instance.componentType, instance.componentVersion);
    if (definition.category === "logic") continue;
    const presentation = graph.presentation.nodes[instance.id] ?? {};
    if (presentation.visible === false || (presentation.visible === undefined && definition.presentation?.visibleByDefault === false)) continue;
    const id = presentation.group?.trim() || "Application";
    const order = presentation.order ?? Number.MAX_SAFE_INTEGER;
    let group = grouped.get(id);
    if (!group) {
      group = { id, label: id, nodes: [], firstOrder: order };
      grouped.set(id, group);
    }
    group.firstOrder = Math.min(group.firstOrder, order);
    group.nodes.push({
      instanceId: instance.id,
      definition,
      presentation: {
        ...presentation,
        minWidth: presentation.minWidth ?? definition.presentation?.minWidth,
        preferredWidth: presentation.preferredWidth ?? definition.presentation?.preferredWidth,
        maxWidth: presentation.maxWidth ?? definition.presentation?.maxWidth,
      },
    });
  }

  const breakpoint = graph.presentation.breakpoints.mobile;
  const groups = [...grouped.values()]
    .map((group) => ({ ...group, nodes: group.nodes.sort((left, right) => {
      const leftOrder = left.presentation.order ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = right.presentation.order ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder || left.instanceId.localeCompare(right.instanceId);
    }) }))
    .sort((left, right) => left.firstOrder - right.firstOrder || left.id.localeCompare(right.id));

  return {
    title: graph.presentation.title,
    description: graph.presentation.description,
    viewport: availableWidth < breakpoint ? "mobile" : "desktop",
    groups,
  };
}
