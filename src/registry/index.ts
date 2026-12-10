import { createComponentRegistry } from "./builtins";

export { createComponentRegistry };
export { ComponentRegistry } from "./registry";
export type { ComponentDefinition, ComponentExecutionContext, ComponentRenderer, PortDefinition } from "./types";

export const componentRegistry = createComponentRegistry();
