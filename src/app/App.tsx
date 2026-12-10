import { useEffect, useMemo, useState } from "react";
import { duplicateNode, removeNode } from "../graph/authoring";
import { createApplicationDocument } from "../graph/document";
import { commitGraph as commitHistory, redoGraph, undoGraph } from "../graph/history";
import type { ApplicationDocument, ApplicationGraph, RuntimeCheckpoint } from "../graph/types";
import { createSavingsGraph } from "../examples/templates";
import { componentRegistry } from "../registry";
import { registerNumericFormula } from "../registry/formula";
import type { NumericFormulaSpec } from "../registry/types";
import { emptyRuntimeCheckpoint, runGraph, setInputValue } from "../runtime/engine";
import type { RuntimeSnapshot } from "../runtime/types";
import { ComponentGlyph } from "../ui/ComponentGlyph";
import { DisplayRenderer } from "./DisplayRenderer";
import { ExportDialog } from "./ExportDialog";
import { GraphEditor } from "./GraphEditor";
import { InspectorPanel } from "./InspectorPanel";
import { FormulaStudio } from "./FormulaStudio";
import { RuntimePanel } from "./RuntimePanel";
import { activeCheckpoint, activeGraph, loadWorkspace, makeAppRecord, saveWorkspace, type WorkspaceState } from "./storage";

type Mode = "display" | "edit" | "dev";

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspace());
  const [mode, setMode] = useState<Mode>("edit");
  const [exportOpen, setExportOpen] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [newAppOpen, setNewAppOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>();
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [compactPanel, setCompactPanel] = useState<"library" | "inspector" | undefined>();

  const graph = activeGraph(workspace);
  const checkpoint = activeCheckpoint(workspace);
  const record = workspace.apps[workspace.activeAppId]!;
  const runtime = useMemo(() => safeRunGraph(graph, checkpoint), [graph, checkpoint]);
  const applicationDocument = useMemo(() => createApplicationDocument(graph, checkpoint, componentRegistry), [graph, checkpoint, workspace.formulaComponents]);

  useEffect(() => saveWorkspace(workspace), [workspace]);
  useEffect(() => { setSelectedNodeId(undefined); setSelectedEdgeId(undefined); }, [workspace.activeAppId]);

  function commitGraph(nextGraph: ApplicationGraph) {
    setWorkspace((current) => {
      const active = current.apps[current.activeAppId]!;
      return {
        ...current,
        apps: {
          ...current.apps,
          [current.activeAppId]: { ...active, history: commitHistory(active.history, nextGraph) },
        },
      };
    });
  }

  function updateActiveGraph(change: (graph: ApplicationGraph) => ApplicationGraph) {
    commitGraph(change(graph));
  }

  function changeInput(nodeId: string, value: number) {
    try {
      const nextCheckpoint = setInputValue(graph, componentRegistry, checkpoint, nodeId, "value", value);
      setWorkspace((current) => {
        const active = current.apps[current.activeAppId]!;
        return {
          ...current,
          apps: { ...current.apps, [current.activeAppId]: { ...active, runtimeState: nextCheckpoint } },
        };
      });
      setNotice(undefined);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Input could not be updated.");
    }
  }

  function undo() {
    setWorkspace((current) => {
      const active = current.apps[current.activeAppId]!;
      return { ...current, apps: { ...current.apps, [current.activeAppId]: { ...active, history: undoGraph(active.history) } } };
    });
  }

  function redo() {
    setWorkspace((current) => {
      const active = current.apps[current.activeAppId]!;
      return { ...current, apps: { ...current.apps, [current.activeAppId]: { ...active, history: redoGraph(active.history) } } };
    });
  }

  function createSavingsApplication() {
    const template = createSavingsGraph(componentRegistry);
    const suffix = Object.keys(workspace.apps).filter((id) => id.startsWith("savings-projection")).length + 1;
    const id = `savings-projection-${suffix}`;
    const name = suffix === 1 ? "Savings projection" : `Savings projection ${suffix}`;
    const newGraph = cloneGraph(template, id, name);
    setWorkspace((current) => ({
      ...current,
      activeAppId: id,
      apps: { ...current.apps, [id]: makeAppRecord(newGraph, emptyRuntimeCheckpoint()) },
    }));
    setMode("edit");
    setNewAppOpen(false);
    setNotice(`${name} created from reusable components.`);
  }

  function importDocument(document: ApplicationDocument) {
    const importedGraph = document.graph;
    setWorkspace((current) => ({
      ...current,
      activeAppId: importedGraph.id,
      formulaComponents: [...new Map([
        ...current.formulaComponents,
        ...(document.formulaComponents ?? []),
      ].map((spec) => [`${spec.type}@${spec.version}`, spec] as const)).values()],
      apps: {
        ...current.apps,
        [importedGraph.id]: makeAppRecord(importedGraph, document.runtimeState),
      },
    }));
    setMode("edit");
    setNotice(`${importedGraph.name} imported and validated.`);
  }

  function changeApp(id: string) {
    if (workspace.apps[id]) {
      setWorkspace((current) => ({ ...current, activeAppId: id }));
      setNotice(undefined);
    }
  }

  function saveFormula(spec: NumericFormulaSpec) {
    registerNumericFormula(componentRegistry, spec);
    setWorkspace((current) => ({
      ...current,
      formulaComponents: [...current.formulaComponents.filter((existing) => `${existing.type}@${existing.version}` !== `${spec.type}@${spec.version}`), structuredClone(spec)],
    }));
    setNotice(`${spec.name} ${spec.version} saved to the component library.`);
  }

  const appOptions = Object.values(workspace.apps).map((app) => app.history.present);

  return (
    <div className={`app-shell app-shell--${mode} ${compactPanel ? `app-shell--panel-${compactPanel}` : ""}`}>
      <AppHeader
        graph={graph}
        mode={mode}
        appOptions={appOptions}
        canUndo={record.history.past.length > 0}
        canRedo={record.history.future.length > 0}
        onModeChange={setMode}
        onNewFormula={() => setFormulaOpen(true)}
        onAppChange={changeApp}
        onNewApp={() => setNewAppOpen(true)}
        onUndo={undo}
        onRedo={redo}
        onExport={() => setExportOpen(true)}
      />

      {mode !== "display" && <nav className="compact-panel-tabs" aria-label="Studio panels">
        <button type="button" aria-pressed={compactPanel === "library"} onClick={() => setCompactPanel(compactPanel === "library" ? undefined : "library")}>{mode === "dev" ? "Runtime" : "Components"}</button>
        <button type="button" aria-pressed={compactPanel === "inspector"} onClick={() => setCompactPanel(compactPanel === "inspector" ? undefined : "inspector")}>Properties</button>
        {compactPanel && <button type="button" onClick={() => setCompactPanel(undefined)}>Back to canvas</button>}
      </nav>}

      {mode === "display" ? (
        <DisplayRenderer graph={graph} runtime={runtime} registry={componentRegistry} onInputChange={changeInput} />
      ) : mode === "edit" ? (
        <div className="studio-grid studio-grid--edit">
          <GraphEditor
            graph={graph}
            runtime={runtime}
            registry={componentRegistry}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            onSelectNode={setSelectedNodeId}
            onSelectEdge={setSelectedEdgeId}
            onCommitGraph={commitGraph}
            onInputChange={changeInput}
          />
          <InspectorPanel
            mode="edit"
            graph={graph}
            registry={componentRegistry}
            runtime={runtime}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            onCommitGraph={commitGraph}
            onDuplicate={(id) => updateActiveGraph((current) => duplicateNode(current, componentRegistry, id))}
            onRemove={(id) => { updateActiveGraph((current) => removeNode(current, id)); setSelectedNodeId(undefined); }}
            onDisconnect={(id) => updateActiveGraph((current) => ({ ...current, connections: current.connections.filter((edge) => edge.id !== id) }))}
          />
        </div>
      ) : (
        <div className="studio-grid studio-grid--dev">
          <RuntimePanel graph={graph} registry={componentRegistry} runtime={runtime} onNewFormula={() => setFormulaOpen(true)} />
          <GraphEditor
            graph={graph}
            runtime={runtime}
            registry={componentRegistry}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            onSelectNode={setSelectedNodeId}
            onSelectEdge={setSelectedEdgeId}
            onCommitGraph={commitGraph}
            onInputChange={changeInput}
            showLibrary={false}
          />
          <InspectorPanel
            mode="dev"
            graph={graph}
            registry={componentRegistry}
            runtime={runtime}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            onCommitGraph={commitGraph}
            onDuplicate={(id) => updateActiveGraph((current) => duplicateNode(current, componentRegistry, id))}
            onRemove={(id) => { updateActiveGraph((current) => removeNode(current, id)); setSelectedNodeId(undefined); }}
            onDisconnect={(id) => updateActiveGraph((current) => ({ ...current, connections: current.connections.filter((edge) => edge.id !== id) }))}
          />
        </div>
      )}

      {notice && <div className="app-toast" role="status"><span>{notice}</span><button className="toast-close" type="button" aria-label="Dismiss" onClick={() => setNotice(undefined)}>×</button></div>}
      {Object.keys(runtime.errors).length > 0 && <div className="runtime-toast" role="status">Runtime has {Object.keys(runtime.errors).length} component error{Object.keys(runtime.errors).length === 1 ? "" : "s"}. Inspect Dev Mode for details.</div>}

      {exportOpen && (
        <ExportDialog document={applicationDocument} registry={componentRegistry} onClose={() => setExportOpen(false)} onImport={importDocument} />
      )}
      {formulaOpen && <FormulaStudio
        registry={componentRegistry}
        formulas={workspace.formulaComponents}
        onClose={() => setFormulaOpen(false)}
        onSave={(spec) => { saveFormula(spec); setFormulaOpen(false); }}
      />}
      {newAppOpen && <NewApplicationDialog onClose={() => setNewAppOpen(false)} onCreate={createSavingsApplication} />}
    </div>
  );
}

function AppHeader({
  graph,
  mode,
  appOptions,
  canUndo,
  canRedo,
  onModeChange,
  onNewFormula,
  onAppChange,
  onNewApp,
  onUndo,
  onRedo,
  onExport,
}: {
  graph: ApplicationGraph;
  mode: Mode;
  appOptions: ApplicationGraph[];
  canUndo: boolean;
  canRedo: boolean;
  onModeChange: (mode: Mode) => void;
  onNewFormula: () => void;
  onAppChange: (id: string) => void;
  onNewApp: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
}) {
  const modes: { id: Mode; label: string }[] = [
    { id: "display", label: "Display" },
    { id: "edit", label: "Edit" },
    { id: "dev", label: "Dev" },
  ];
  return (
    <header className="app-header">
      <div className="brand-project">
        <a className="brand-lockup brand-home-link" href={import.meta.env.BASE_URL} aria-label="Back to Malleable project home"><ComponentGlyph kind="brand" className="brand-glyph" /><span>Malleable</span></a>
        <span className="header-divider" aria-hidden="true" />
        <label className="project-picker" aria-label="Current application">
          <select value={graph.id} onChange={(event) => onAppChange(event.currentTarget.value)}>
            {appOptions.map((app) => <option key={app.id} value={app.id}>{app.name}</option>)}
          </select>
          <span className="select-caret" aria-hidden="true">⌄</span>
        </label>
        <button className="new-app-button" type="button" onClick={onNewApp} aria-label="Create a new application">+</button>
      </div>
      <nav className="mode-tabs" aria-label="Application mode">
        {modes.map((item) => <button key={item.id} type="button" aria-pressed={mode === item.id} className={mode === item.id ? "is-active" : ""} onClick={() => onModeChange(item.id)}>{item.label}</button>)}
      </nav>
      <div className="header-actions">
        {mode === "dev" && <button className="toolbar-button formula-create-button" type="button" aria-label="New formula" title="Create a numeric formula" onClick={onNewFormula}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg><span>New formula</span></button>}
        {mode !== "display" && <>
          <button className="toolbar-button" type="button" onClick={onUndo} disabled={!canUndo}><ActionIcon kind="undo" />Undo</button>
          <button className="toolbar-button" type="button" onClick={onRedo} disabled={!canRedo}><ActionIcon kind="redo" />Redo</button>
        </>}
        <button className="primary-button export-button" type="button" onClick={onExport}><ActionIcon kind="export" />Export</button>
      </div>
    </header>
  );
}

function ActionIcon({ kind }: { kind: "undo" | "redo" | "export" }) {
  if (kind === "undo") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5 3 9l4 4M4 9h7a5 5 0 0 1 5 5v1" /></svg>;
  if (kind === "redo") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13 5 4 4-4 4m3-4H9a5 5 0 0 0-5 5v1" /></svg>;
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12V3m0 0L6.5 6.5M10 3l3.5 3.5M4 11v5h12v-5" /></svg>;
}

function NewApplicationDialog({ onClose, onCreate }: { onClose: () => void; onCreate: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card new-app-dialog" role="dialog" aria-modal="true" aria-labelledby="new-app-title">
        <header className="modal-header">
          <div><h2 id="new-app-title">Create an application</h2><p>Start from a reusable graph, then edit its components.</p></div>
          <button className="icon-button modal-close" type="button" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className="starter-app-row">
          <div className="starter-app-glyph"><ComponentGlyph kind="calculation" className="component-glyph" /></div>
          <div><h3>Savings projection</h3><p>Two number inputs, a calculation and a result component.</p></div>
          <button className="primary-button" type="button" onClick={onCreate}>Create</button>
        </div>
        <p className="dialog-footnote">The graph uses the same registry, authoring API and runtime as the mortgage calculator.</p>
      </section>
    </div>
  );
}

function cloneGraph(graph: ApplicationGraph, id: string, name: string): ApplicationGraph {
  const nodeIds = new Map(graph.nodes.map((node) => [node.id, newId("node")]));
  const nodes = graph.nodes.map((node) => ({ ...structuredClone(node), id: nodeIds.get(node.id)! }));
  const positions = Object.fromEntries(Object.entries(graph.editorLayout.positions).map(([nodeId, point]) => [nodeIds.get(nodeId)!, { ...point }]));
  const sizes = Object.fromEntries(Object.entries(graph.editorLayout.sizes).map(([nodeId, size]) => [nodeIds.get(nodeId)!, { ...size }]));
  const presentationNodes = Object.fromEntries(Object.entries(graph.presentation.nodes).map(([nodeId, hints]) => [nodeIds.get(nodeId)!, { ...hints }]));
  return {
    ...structuredClone(graph),
    id,
    name,
    nodes,
    connections: graph.connections.map((edge) => ({
      ...structuredClone(edge),
      id: newId("edge"),
      source: { ...edge.source, nodeId: nodeIds.get(edge.source.nodeId)! },
      target: { ...edge.target, nodeId: nodeIds.get(edge.target.nodeId)! },
    })),
    editorLayout: { positions, sizes },
    presentation: { ...structuredClone(graph.presentation), title: name, nodes: presentationNodes },
  };
}

function newId(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}`;
}

function safeRunGraph(graph: ApplicationGraph, checkpoint: RuntimeCheckpoint): RuntimeSnapshot {
  try {
    return runGraph(graph, componentRegistry, checkpoint);
  } catch (error) {
    return {
      inputValues: checkpoint.inputValues,
      outputs: {},
      statuses: {},
      errors: { graph: error instanceof Error ? error.message : "Application graph could not run." },
      executionOrder: [],
    };
  }
}
