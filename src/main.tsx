import { lazy, StrictMode, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@xyflow/react/style.css";
import "./styles.css";
import { ProjectHome } from "./app/ProjectHome";

const App = lazy(() => import("./app/App").then(({ App: app }) => ({ default: app })));

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing application root element");
}

function Site() {
  const [studioOpen, setStudioOpen] = useState(() => window.location.hash === "#studio");

  useEffect(() => {
    const updateRoute = () => setStudioOpen(window.location.hash === "#studio");
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);

  return studioOpen
    ? <Suspense fallback={<div className="studio-loading">Loading the studio…</div>}><App /></Suspense>
    : <ProjectHome />;
}

createRoot(root).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
