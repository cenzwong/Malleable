import { useEffect, useState } from "react";
import type { ApplicationDocument } from "../graph/types";
import { parseApplicationDocument, serializeApplicationDocument } from "../graph/document";
import type { ComponentRegistry } from "../registry/registry";

export function ExportDialog({
  document,
  registry,
  onClose,
  onImport,
}: {
  document: ApplicationDocument;
  registry: ComponentRegistry;
  onClose: () => void;
  onImport: (document: ApplicationDocument) => void;
}) {
  const [tab, setTab] = useState<"export" | "import">("export");
  const [text, setText] = useState(() => serializeApplicationDocument(document));
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  useEffect(() => setText(serializeApplicationDocument(document)), [document]);

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("JSON copied.");
      setError(undefined);
    } catch {
      setError("Clipboard access is unavailable. Select and copy the JSON below.");
    }
  }

  function downloadJson() {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${document.graph.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Application JSON downloaded.");
  }

  async function readFile(file?: File) {
    if (!file) return;
    setText(await file.text());
    setError(undefined);
    setNotice(file.name);
  }

  function importJson() {
    try {
      onImport(parseApplicationDocument(text, registry));
      setError(undefined);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import failed.");
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-dialog-title">
        <header className="modal-header">
          <div><h2 id="export-dialog-title">Application JSON</h2><p>Export a portable graph or import a validated application.</p></div>
          <button className="icon-button modal-close" type="button" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className="dialog-tabs" role="tablist" aria-label="JSON actions">
          <button type="button" role="tab" aria-selected={tab === "export"} onClick={() => { setTab("export"); setError(undefined); }}>Export</button>
          <button type="button" role="tab" aria-selected={tab === "import"} onClick={() => { setTab("import"); setError(undefined); }}>Import</button>
        </div>
        {tab === "import" && (
          <label className="file-picker">
            <span>Choose a .json file</span>
            <input type="file" accept="application/json,.json" onChange={(event) => void readFile(event.currentTarget.files?.[0])} />
          </label>
        )}
        <label className="json-editor-label" htmlFor="application-json">{tab === "export" ? "Exported application" : "Application JSON"}</label>
        <textarea id="application-json" className="json-editor" value={text} onChange={(event) => setText(event.currentTarget.value)} spellCheck={false} />
        {error && <p className="dialog-error" role="alert">{error}</p>}
        {notice && !error && <p className="dialog-notice" role="status">{notice}</p>}
        <footer className="modal-actions">
          {tab === "export" ? (
            <>
              <button className="secondary-button" type="button" onClick={() => void copyJson()}>Copy JSON</button>
              <button className="primary-button" type="button" onClick={downloadJson}>Download JSON</button>
            </>
          ) : (
            <>
              <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
              <button className="primary-button" type="button" onClick={importJson}>Import application</button>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}
