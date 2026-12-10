import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@xyflow/react/style.css";
import "./styles.css";
import { App } from "./app/App";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing application root element");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
