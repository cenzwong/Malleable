import type { ApplicationDocument, RuntimeCheckpoint } from "../graph/types";
import { createApplicationDocument, parseApplicationDocument } from "../graph/document";
import { createGraphHistory } from "../graph/history";
import type { ApplicationGraph } from "../graph/types";
import { componentRegistry } from "../registry";
import { createMortgageGraph } from "../examples/templates";
import { registerNumericFormula, validateNumericFormulaSpec } from "../registry/formula";
import type { NumericFormulaSpec } from "../registry/types";

const STORAGE_KEY = "malleable:workspace:v1";

export interface AppRecord {
  history: ReturnType<typeof createGraphHistory>;
  runtimeState: RuntimeCheckpoint;
}

export interface WorkspaceState {
  activeAppId: string;
  apps: Record<string, AppRecord>;
  formulaComponents: NumericFormulaSpec[];
}

interface StoredWorkspace {
  activeAppId?: string;
  apps?: Record<string, unknown>;
  formulaComponents?: unknown[];
}

function fallbackWorkspace(): WorkspaceState {
  const graph = createMortgageGraph(componentRegistry);
  return {
    activeAppId: graph.id,
    formulaComponents: [],
    apps: {
      [graph.id]: {
        history: createGraphHistory(graph),
        runtimeState: { inputValues: {} },
      },
    },
  };
}

export function loadWorkspace(): WorkspaceState {
  const fallback = fallbackWorkspace();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const stored = JSON.parse(raw) as StoredWorkspace;
    if (!stored.apps || typeof stored.apps !== "object") return fallback;
    const formulaComponents: NumericFormulaSpec[] = [];
    for (const value of stored.formulaComponents ?? []) {
      try {
        const spec = validateNumericFormulaSpec(value);
        registerNumericFormula(componentRegistry, spec);
        formulaComponents.push(spec);
      } catch {
        // A bad formula entry should not make other saved applications unavailable.
      }
    }
    const apps: WorkspaceState["apps"] = {};
    for (const storedDocument of Object.values(stored.apps)) {
      try {
        const document = parseApplicationDocument(JSON.stringify(storedDocument), componentRegistry);
        apps[document.graph.id] = {
          history: createGraphHistory(document.graph),
          runtimeState: document.runtimeState,
        };
      } catch {
        // Keep other valid local apps available if one saved document is corrupt.
      }
    }
    if (!apps[fallback.activeAppId]) apps[fallback.activeAppId] = fallback.apps[fallback.activeAppId]!;
    const activeAppId = stored.activeAppId && apps[stored.activeAppId] ? stored.activeAppId : fallback.activeAppId;
    return { activeAppId, apps, formulaComponents };
  } catch {
    return fallback;
  }
}

export function saveWorkspace(workspace: WorkspaceState): void {
  if (typeof window === "undefined") return;
  const apps: Record<string, ApplicationDocument> = {};
  for (const [id, record] of Object.entries(workspace.apps)) {
    apps[id] = createApplicationDocument(record.history.present, record.runtimeState);
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      activeAppId: workspace.activeAppId,
      apps,
      formulaComponents: workspace.formulaComponents,
    }));
  } catch {
    // Quota/private-mode failures should not interrupt a live editing session.
  }
}

export function createInitialCheckpoint(): RuntimeCheckpoint {
  return { inputValues: {} };
}

export function makeAppRecord(graph: ApplicationGraph, runtimeState = createInitialCheckpoint()): AppRecord {
  return { history: createGraphHistory(graph), runtimeState };
}

export function activeGraph(workspace: WorkspaceState): ApplicationGraph {
  return workspace.apps[workspace.activeAppId]!.history.present;
}

export function activeCheckpoint(workspace: WorkspaceState): RuntimeCheckpoint {
  return workspace.apps[workspace.activeAppId]!.runtimeState;
}
