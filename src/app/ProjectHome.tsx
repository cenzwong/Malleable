import { useMemo } from "react";
import { createMortgageGraph } from "../examples/templates";
import { componentRegistry } from "../registry";
import { runGraph } from "../runtime/engine";
import { ComponentGlyph } from "../ui/ComponentGlyph";

const sourceUrl = "https://github.com/cenzwong/Malleable";

export function ProjectHome() {
  const monthlyPayment = useMemo(() => {
    const graph = createMortgageGraph(componentRegistry);
    const snapshot = runGraph(graph, componentRegistry);
    const value = snapshot.outputs["monthly-payment"]?.value;
    return typeof value === "number" ? value : undefined;
  }, []);
  const paymentLabel = monthlyPayment === undefined
    ? "Unavailable"
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(monthlyPayment);

  return (
    <main className="project-home">
      <header className="site-header">
        <a className="site-brand" href={import.meta.env.BASE_URL} aria-label="Malleable home">
          <ComponentGlyph kind="brand" className="site-brand-glyph" />
          <span>Malleable</span>
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#mortgage-example">Mortgage example</a>
        </nav>
        <a className="site-button site-button--primary site-header-cta" href="#studio">Open studio <span aria-hidden="true">↗</span></a>
      </header>

      <section className="site-hero site-width">
        <div className="site-hero-copy">
          <h1>Build applications from connected components.</h1>
          <p>Malleable turns a versioned component graph into a deterministic, responsive application, with a visual studio for editing it.</p>
          <div className="site-hero-actions">
            <a className="site-button site-button--primary" href="#mortgage-example">Explore the mortgage example <span aria-hidden="true">↓</span></a>
            <a className="site-button site-button--quiet" href={`${sourceUrl}/tree/main/src`}>Read the source</a>
          </div>
        </div>
        <MortgageGraphDiagram />
      </section>

      <section className="site-section site-width" id="how-it-works">
        <div className="site-section-heading">
          <h2>One graph, a complete application.</h2>
          <p>Keep inputs, calculations and presentation connected in one versioned model.</p>
        </div>
        <div className="site-steps">
          <article className="site-step">
            <span className="site-step-number">01</span>
            <h3>Define components</h3>
            <p>Reusable components declare their configuration, typed ports and implementation in a registry.</p>
          </article>
          <article className="site-step">
            <span className="site-step-number">02</span>
            <h3>Connect the graph</h3>
            <p>Connect inputs to calculations and outputs. The graph records what the application needs to do.</p>
          </article>
          <article className="site-step">
            <span className="site-step-number">03</span>
            <h3>Run and present</h3>
            <p>A deterministic runtime executes the graph, then presentation components render the responsive result.</p>
          </article>
        </div>
      </section>

      <section className="site-example" id="mortgage-example">
        <div className="site-width site-example-inner">
          <div className="site-section-heading site-example-heading">
            <h2>A mortgage calculator, assembled from components.</h2>
            <p>The same graph drives the editor, calculation and responsive display.</p>
          </div>
          <div className="site-example-grid">
            <div className="site-code-column">
              <pre className="site-code"><code><span className="code-keyword">import</span> {'{ createMortgageGraph }'} <span className="code-keyword">from</span> <span className="code-string">"./examples/templates"</span>;
<span className="code-keyword">import</span> {'{ createComponentRegistry }'} <span className="code-keyword">from</span> <span className="code-string">"./registry"</span>;
<span className="code-keyword">import</span> {'{ runGraph }'} <span className="code-keyword">from</span> <span className="code-string">"./runtime/engine"</span>;

<span className="code-keyword">const</span> registry = createComponentRegistry();
<span className="code-keyword">const</span> graph = createMortgageGraph(registry);
<span className="code-keyword">const</span> snapshot = runGraph(graph, registry);

snapshot.outputs[<span className="code-string">"monthly-payment"</span>].value;
<span className="code-comment">// {paymentLabel}</span></code></pre>
              <a className="site-source-link" href={`${sourceUrl}/blob/main/src/examples/templates.ts`}>See the mortgage graph in src/examples/templates.ts <span aria-hidden="true">↗</span></a>
            </div>
            <div className="site-example-result">
              <MortgageGraphDiagram compact />
              <div className="site-payment-result"><span>Monthly payment</span><strong>{paymentLabel}</strong></div>
              <a className="site-button site-button--primary site-example-cta" href="#studio">Open the mortgage example <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer site-width">
        <a className="site-brand site-brand--footer" href={import.meta.env.BASE_URL}>
          <ComponentGlyph kind="brand" className="site-brand-glyph" />
          <span>Malleable</span>
        </a>
        <p>A local-first framework for building applications from connected components.</p>
        <a href={sourceUrl}>View the project on GitHub <span aria-hidden="true">↗</span></a>
      </footer>
    </main>
  );
}

function MortgageGraphDiagram({ compact = false }: { compact?: boolean }) {
  return (
    <figure className={`mortgage-diagram${compact ? " mortgage-diagram--compact" : ""}`}>
      <svg viewBox="0 0 760 440" role="img" aria-labelledby={compact ? "graph-title-compact graph-desc-compact" : "graph-title graph-desc"}>
        <title id={compact ? "graph-title-compact" : "graph-title"}>Mortgage calculator component graph</title>
        <desc id={compact ? "graph-desc-compact" : "graph-desc"}>Property price, deposit, interest rate and term connect to a mortgage calculation, which produces payment, principal and interest outputs.</desc>
        <defs>
          <marker id={compact ? "diagram-arrow-compact" : "diagram-arrow"} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0 0 7 3.5 0 7Z" fill="#145dff" />
          </marker>
        </defs>
        <g className="diagram-edges">
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M236 58 C285 58 283 171 328 184" />
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M236 151 C278 151 288 186 328 197" />
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M236 244 C278 244 288 210 328 203" />
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M236 337 C285 337 283 224 328 216" />
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M477 185 C525 185 512 98 557 98" />
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M477 201 C525 201 512 215 557 215" />
          <path markerEnd={`url(#${compact ? "diagram-arrow-compact" : "diagram-arrow"})`} d="M477 217 C525 217 512 332 557 332" />
        </g>
        <g className="diagram-inputs">
          <DiagramNode x={8} y={31} label="Property price" kind="input" />
          <DiagramNode x={8} y={124} label="Deposit" kind="input" />
          <DiagramNode x={8} y={217} label="Interest rate" kind="input" />
          <DiagramNode x={8} y={310} label="Term" kind="input" />
        </g>
        <g className="diagram-calculation">
          <rect x="328" y="166" width="149" height="70" rx="11" />
          <text x="402.5" y="195" textAnchor="middle">Mortgage</text>
          <text x="402.5" y="216" textAnchor="middle">calculation</text>
        </g>
        <g className="diagram-outputs">
          <DiagramNode x={557} y={71} label="Monthly payment" kind="output" />
          <DiagramNode x={557} y={188} label="Loan principal" kind="output" />
          <DiagramNode x={557} y={305} label="Total interest" kind="output" />
        </g>
      </svg>
      <div className="diagram-mobile" role="img" aria-label="Property price, deposit, interest rate and term flow into a mortgage calculation, which produces monthly payment, loan principal and total interest outputs.">
        <div className="diagram-mobile-nodes diagram-mobile-inputs">
          <span>Property price</span><span>Deposit</span><span>Interest rate</span><span>Term</span>
        </div>
        <div className="diagram-mobile-calculation"><span aria-hidden="true">↓</span><strong>Mortgage calculation</strong><span aria-hidden="true">↓</span></div>
        <div className="diagram-mobile-nodes diagram-mobile-outputs">
          <span>Monthly payment</span><span>Loan principal</span><span>Total interest</span>
        </div>
      </div>
    </figure>
  );
}

function DiagramNode({ x, y, label, kind }: { x: number; y: number; label: string; kind: "input" | "output" }) {
  return (
    <g className={`diagram-node diagram-node--${kind}`}>
      <rect x={x} y={y} width="195" height="55" rx="9" />
      <rect className="diagram-node-glyph" x={x + 16} y={y + 17} width="21" height="21" rx="4" />
      <path className="diagram-node-glyph-line" d={`M${x + 21} ${y + 24}h11M${x + 21} ${y + 30}h11`} />
      <text x={x + 49} y={y + 34}>{label}</text>
    </g>
  );
}
