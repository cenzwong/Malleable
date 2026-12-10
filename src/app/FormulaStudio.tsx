import { useMemo, useState } from "react";
import type { ComponentRegistry } from "../registry/registry";
import { nextFormulaVersion, runNumericFormulaTests, validateNumericFormulaSpec } from "../registry/formula";
import type { NumericFormulaSpec } from "../registry/types";

interface FormulaInputDraft {
  id: string;
  name: string;
  testValue: string;
}

const initialInputs: FormulaInputDraft[] = [
  { id: "amount", name: "Amount", testValue: "1000" },
  { id: "rate", name: "Rate", testValue: "0.05" },
];

export function FormulaStudio({
  registry,
  formulas,
  onClose,
  onSave,
}: {
  registry: ComponentRegistry;
  formulas: NumericFormulaSpec[];
  onClose: () => void;
  onSave: (formula: NumericFormulaSpec) => void;
}) {
  const [name, setName] = useState("Amount at a rate");
  const [componentId, setComponentId] = useState("amount-at-a-rate");
  const [expression, setExpression] = useState("amount * rate");
  const [inputs, setInputs] = useState<FormulaInputDraft[]>(initialInputs);
  const [outputId, setOutputId] = useState("value");
  const [outputName, setOutputName] = useState("Value");
  const [expected, setExpected] = useState("50");
  const [testResult, setTestResult] = useState<{ signature: string; passed: boolean; actual?: number; error?: string }>();

  const type = `logic.formula.${componentId}`;
  const version = useMemo(() => nextFormulaVersion(registry, type), [registry, type, formulas]);
  let draft: NumericFormulaSpec | undefined;
  let draftError: string | undefined;
  try {
    const testInputs = Object.fromEntries(inputs.map((input) => {
      const value = Number(input.testValue);
      if (!input.testValue.trim() || !Number.isFinite(value)) throw new Error(`Enter a finite test value for ${input.id || "each input"}.`);
      return [input.id, value];
    }));
    const expectedValue = Number(expected);
    if (!expected.trim() || !Number.isFinite(expectedValue)) throw new Error("Enter a finite expected result.");
    draft = validateNumericFormulaSpec({
      type,
      version,
      name,
      expression,
      inputs: inputs.map(({ id, name: inputName }) => ({ id, name: inputName })),
      output: { id: outputId, name: outputName },
      testCases: [{ inputs: testInputs, expected: expectedValue }],
    });
  } catch (error) {
    draftError = error instanceof Error ? error.message : "Formula definition is invalid.";
  }
  const signature = draft ? JSON.stringify(draft) : undefined;
  const latestTests = formulas.filter((formula) => formula.type === type).sort((left, right) => compareVersions(right.version, left.version));
  const currentTestPassed = Boolean(signature && testResult?.signature === signature && testResult.passed);

  function updateInput(index: number, patch: Partial<FormulaInputDraft>) {
    setInputs((current) => current.map((input, inputIndex) => inputIndex === index ? { ...input, ...patch } : input));
    setTestResult(undefined);
  }

  function runTest() {
    if (!draft || !signature) return;
    const result = runNumericFormulaTests(draft)[0];
    setTestResult({ signature, ...result });
  }

  function save() {
    if (!draft || !currentTestPassed) return;
    onSave(draft);
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card formula-studio" role="dialog" aria-modal="true" aria-labelledby="formula-studio-title">
        <header className="modal-header">
          <div><h2 id="formula-studio-title">Create a numeric formula</h2><p>Define reusable numeric ports and a safe arithmetic expression.</p></div>
          <button className="icon-button modal-close" type="button" aria-label="Close" onClick={onClose}>×</button>
        </header>

        <div className="formula-studio-body">
          <div className="formula-definition-fields">
            <div className="formula-field-pair">
              <label className="inspector-field"><span>Component name</span><input value={name} maxLength={60} onChange={(event) => { setName(event.currentTarget.value); setTestResult(undefined); }} /></label>
              <label className="inspector-field"><span>Component id</span><input value={componentId} maxLength={48} spellCheck={false} onChange={(event) => { setComponentId(event.currentTarget.value); setTestResult(undefined); }} /><small>logic.formula.{componentId || "…"}</small></label>
            </div>
            <label className="inspector-field formula-expression-field">
              <span>Expression</span>
              <textarea value={expression} spellCheck={false} onChange={(event) => { setExpression(event.currentTarget.value); setTestResult(undefined); }} />
              <small>Use input ids with +, −, ×, ÷, ^, unary signs, and parentheses. No code is evaluated.</small>
            </label>
          </div>

          <section className="formula-editor-section" aria-labelledby="formula-inputs-title">
            <div className="formula-section-heading"><div><h3 id="formula-inputs-title">Numeric inputs</h3><p>Port ids are the names used in the expression.</p></div><button className="secondary-button" type="button" onClick={() => { setInputs((current) => [...current, { id: `input${current.length + 1}`, name: `Input ${current.length + 1}`, testValue: "1" }]); setTestResult(undefined); }} disabled={inputs.length >= 8}>Add input</button></div>
            <div className="formula-input-list">
              {inputs.map((input, index) => (
                <div className="formula-input-row" key={index}>
                  <label className="inspector-field"><span>Port id</span><input value={input.id} maxLength={32} spellCheck={false} onChange={(event) => updateInput(index, { id: event.currentTarget.value })} /></label>
                  <label className="inspector-field"><span>Port name</span><input value={input.name} maxLength={48} onChange={(event) => updateInput(index, { name: event.currentTarget.value })} /></label>
                  <label className="inspector-field"><span>Test value</span><input type="number" step="any" value={input.testValue} onChange={(event) => updateInput(index, { testValue: event.currentTarget.value })} /></label>
                  <button className="formula-remove-input" type="button" aria-label={`Remove ${input.id || "input"}`} onClick={() => { setInputs((current) => current.filter((_, inputIndex) => inputIndex !== index)); setTestResult(undefined); }} disabled={inputs.length <= 1}>×</button>
                </div>
              ))}
            </div>
          </section>

          <div className="formula-field-pair formula-output-fields">
            <label className="inspector-field"><span>Output id</span><input value={outputId} maxLength={32} spellCheck={false} onChange={(event) => { setOutputId(event.currentTarget.value); setTestResult(undefined); }} /></label>
            <label className="inspector-field"><span>Output name</span><input value={outputName} maxLength={48} onChange={(event) => { setOutputName(event.currentTarget.value); setTestResult(undefined); }} /></label>
          </div>

          <section className="formula-test-card" aria-labelledby="formula-test-title">
            <div className="formula-section-heading"><div><h3 id="formula-test-title">Component test</h3><p>Run the formula with the sample values before saving it.</p></div><label className="inspector-field formula-expected"><span>Expected result</span><input type="number" step="any" value={expected} onChange={(event) => { setExpected(event.currentTarget.value); setTestResult(undefined); }} /></label></div>
            {draftError && <p className="formula-validation-error" role="alert">{draftError}</p>}
            {testResult && testResult.signature === signature && <p className={testResult.passed ? "formula-test-result is-pass" : "formula-test-result is-fail"} role="status">{testResult.passed ? `Pass · ${testResult.actual}` : testResult.error ?? `Expected ${expected}, received ${testResult.actual}.`}</p>}
            <button className="secondary-button formula-run-test" type="button" onClick={runTest} disabled={!draft}>Run test</button>
          </section>

          <section className="formula-version-section" aria-label="Formula versions">
            <div><strong>Version {version}</strong><span>{latestTests.length === 0 ? "First saved version" : "Next patch version; previous versions stay available to existing graphs"}</span></div>
            {latestTests.length > 0 && <small>Existing: {latestTests.map((formula) => formula.version).join(", ")}</small>}
          </section>
        </div>

        <footer className="modal-actions formula-studio-actions">
          <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
          <button className="primary-button" type="button" onClick={save} disabled={!currentTestPassed}>Save component {version}</button>
        </footer>
      </section>
    </div>
  );
}

function compareVersions(left: string, right: string): number {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) if (a[index] !== b[index]) return (a[index] ?? 0) - (b[index] ?? 0);
  return 0;
}
