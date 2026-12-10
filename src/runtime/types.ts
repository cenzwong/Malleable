import type { JsonValue, RuntimeCheckpoint } from "../graph/types";

export interface RuntimeSnapshot {
  inputValues: RuntimeCheckpoint["inputValues"];
  outputs: Record<string, Record<string, JsonValue>>;
  statuses: Record<string, "ready" | "error">;
  errors: Record<string, string>;
  executionOrder: string[];
}
