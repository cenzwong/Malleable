import type { ComponentDefinition } from "./types";

function keyFor(type: string, version: string): string {
  return `${type}@${version}`;
}

export class ComponentRegistry {
  private readonly definitions = new Map<string, ComponentDefinition>();

  register(definition: ComponentDefinition): void {
    const key = keyFor(definition.type, definition.version);
    if (this.definitions.has(key)) {
      throw new Error(`Component ${key} is already registered`);
    }
    this.definitions.set(key, definition);
  }

  get(type: string, version: string): ComponentDefinition | undefined {
    return this.definitions.get(keyFor(type, version));
  }

  latest(type: string): ComponentDefinition | undefined {
    return this.list().filter((definition) => definition.type === type).sort((left, right) => compareVersions(right.version, left.version))[0];
  }

  require(type: string, version: string): ComponentDefinition {
    const definition = this.get(type, version);
    if (!definition) {
      throw new Error(`Component definition ${type}@${version} is not registered`);
    }
    return definition;
  }

  list(): ComponentDefinition[] {
    return [...this.definitions.values()];
  }

  listLatest(): ComponentDefinition[] {
    const latest = new Map<string, ComponentDefinition>();
    for (const definition of this.definitions.values()) {
      const current = latest.get(definition.type);
      if (!current || compareVersions(definition.version, current.version) > 0) latest.set(definition.type, definition);
    }
    return [...latest.values()];
  }
}

function compareVersions(left: string, right: string): number {
  const leftParts = left.split(".").map(Number);
  const rightParts = right.split(".").map(Number);
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}
