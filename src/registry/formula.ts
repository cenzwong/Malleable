import { z } from "zod";
import type { JsonValue } from "../graph/types";
import { ComponentRegistry } from "./registry";
import type { ComponentDefinition, ComponentExecutionContext, NumericFormulaSpec, PortDefinition } from "./types";

const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const portIdPattern = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;
const formulaPortSchema = z.object({ id: z.string().regex(portIdPattern), name: z.string().trim().min(1).max(48) }).strict();

export const numericFormulaSpecSchema = z.object({
  type: z.string().regex(/^logic\.formula\.[a-z][a-z0-9-]{1,47}$/),
  version: z.string().regex(versionPattern),
  name: z.string().trim().min(1).max(60),
  expression: z.string().trim().min(1).max(512),
  inputs: z.array(formulaPortSchema).min(1).max(8),
  output: formulaPortSchema,
  testCases: z.array(z.object({
    inputs: z.record(z.string(), z.number().finite()),
    expected: z.number().finite(),
  }).strict()).min(1).max(20),
}).strict().superRefine((spec, context) => {
  const inputIds = new Set<string>();
  for (const [index, input] of spec.inputs.entries()) {
    if (inputIds.has(input.id)) context.addIssue({ code: "custom", path: ["inputs", index, "id"], message: `Input id ${input.id} is duplicated.` });
    inputIds.add(input.id);
  }
  if (inputIds.has(spec.output.id)) context.addIssue({ code: "custom", path: ["output", "id"], message: "The output id must differ from every input id." });
  for (const [index, testCase] of spec.testCases.entries()) {
    for (const id of inputIds) {
      if (!(id in testCase.inputs)) context.addIssue({ code: "custom", path: ["testCases", index, "inputs", id], message: `Test case is missing input ${id}.` });
    }
    for (const id of Object.keys(testCase.inputs)) {
      if (!inputIds.has(id)) context.addIssue({ code: "custom", path: ["testCases", index, "inputs", id], message: `Test case contains unknown input ${id}.` });
    }
  }
});

type FormulaExpression =
  | { kind: "number"; value: number }
  | { kind: "input"; id: string }
  | { kind: "unary"; operator: "+" | "-"; value: FormulaExpression }
  | { kind: "binary"; operator: "+" | "-" | "*" | "/" | "^"; left: FormulaExpression; right: FormulaExpression };

interface FormulaToken { kind: "number" | "identifier" | "operator"; value: string }

function tokenize(expression: string): FormulaToken[] {
  if (expression.length > 512) throw new Error("Formula must be 512 characters or fewer.");
  const tokens: FormulaToken[] = [];
  let index = 0;
  const numberPattern = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;
  const identifierPattern = /^[A-Za-z][A-Za-z0-9_]*/;
  while (index < expression.length) {
    const rest = expression.slice(index);
    if (/^\s+/.test(rest)) {
      index += rest.match(/^\s+/)![0].length;
      continue;
    }
    const number = rest.match(numberPattern)?.[0];
    if (number) {
      const value = Number(number);
      if (!Number.isFinite(value)) throw new Error(`Number ${number} is outside the supported range.`);
      tokens.push({ kind: "number", value: number });
      index += number.length;
    } else {
      const identifier = rest.match(identifierPattern)?.[0];
      if (identifier) {
        tokens.push({ kind: "identifier", value: identifier });
        index += identifier.length;
      } else if (/^[()+\-*/^]$/.test(expression[index]!)) {
        tokens.push({ kind: "operator", value: expression[index]! });
        index += 1;
      } else {
        throw new Error(`Unexpected character “${expression[index]}” in formula.`);
      }
    }
    if (tokens.length > 128) throw new Error("Formula is too complex (maximum 128 tokens).");
  }
  return tokens;
}

class FormulaParser {
  private index = 0;
  constructor(private readonly tokens: FormulaToken[], private readonly inputIds: Set<string>) {}

  parse(): FormulaExpression {
    const expression = this.parseSum();
    if (this.index !== this.tokens.length) throw new Error(`Unexpected token “${this.tokens[this.index]!.value}”.`);
    return expression;
  }

  private parseSum(): FormulaExpression {
    let expression = this.parseProduct();
    while (this.peek("+") || this.peek("-")) {
      const operator = this.take().value as "+" | "-";
      expression = { kind: "binary", operator, left: expression, right: this.parseProduct() };
    }
    return expression;
  }

  private parseProduct(): FormulaExpression {
    let expression = this.parseUnary();
    while (this.peek("*") || this.peek("/")) {
      const operator = this.take().value as "*" | "/";
      expression = { kind: "binary", operator, left: expression, right: this.parseUnary() };
    }
    return expression;
  }

  private parseUnary(): FormulaExpression {
    if (this.peek("+") || this.peek("-")) {
      const operator = this.take().value as "+" | "-";
      return { kind: "unary", operator, value: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePower(): FormulaExpression {
    const left = this.parsePrimary();
    if (!this.peek("^")) return left;
    this.take();
    return { kind: "binary", operator: "^", left, right: this.parseUnary() };
  }

  private parsePrimary(): FormulaExpression {
    const token = this.tokens[this.index];
    if (!token) throw new Error("Formula ends before an operand.");
    if (token.kind === "number") {
      this.index += 1;
      return { kind: "number", value: Number(token.value) };
    }
    if (token.kind === "identifier") {
      this.index += 1;
      if (!this.inputIds.has(token.value)) throw new Error(`Unknown input “${token.value}”.`);
      return { kind: "input", id: token.value };
    }
    if (token.value === "(") {
      this.index += 1;
      const expression = this.parseSum();
      if (!this.peek(")")) throw new Error("Formula has an unclosed parenthesis.");
      this.take();
      return expression;
    }
    throw new Error(`Expected a number, input, or “(” but found “${token.value}”.`);
  }

  private peek(value: string): boolean { return this.tokens[this.index]?.value === value; }
  private take(): FormulaToken { return this.tokens[this.index++]!; }
}

function parseFormula(expression: string, inputIds: Set<string>): FormulaExpression {
  const tokens = tokenize(expression);
  if (tokens.length === 0) throw new Error("Formula cannot be empty.");
  return new FormulaParser(tokens, inputIds).parse();
}

function evaluateExpression(expression: FormulaExpression, inputs: Record<string, number>): number {
  switch (expression.kind) {
    case "number": return expression.value;
    case "input": return inputs[expression.id]!;
    case "unary": {
      const value = evaluateExpression(expression.value, inputs);
      return expression.operator === "-" ? -value : value;
    }
    case "binary": {
      const left = evaluateExpression(expression.left, inputs);
      const right = evaluateExpression(expression.right, inputs);
      switch (expression.operator) {
        case "+": return left + right;
        case "-": return left - right;
        case "*": return left * right;
        case "/": return left / right;
        case "^": return left ** right;
      }
    }
  }
}

export function evaluateNumericFormula(expression: string, inputs: Record<string, number>, inputIds: string[]): number {
  const allowedInputs = new Set(inputIds);
  const ast = parseFormula(expression, allowedInputs);
  for (const id of allowedInputs) {
    if (typeof inputs[id] !== "number" || !Number.isFinite(inputs[id])) throw new Error(`Input ${id} must be a finite number.`);
  }
  const value = evaluateExpression(ast, inputs);
  if (!Number.isFinite(value)) throw new Error("Formula result must be a finite number.");
  return value;
}

export function validateNumericFormulaSpec(value: unknown): NumericFormulaSpec {
  const parsed = numericFormulaSpecSchema.safeParse(value);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid numeric formula definition.");
  const spec = parsed.data as NumericFormulaSpec;
  parseFormula(spec.expression, new Set(spec.inputs.map((input) => input.id)));
  return spec;
}

export function runNumericFormulaTests(value: unknown): Array<{ passed: boolean; actual?: number; error?: string }> {
  const spec = validateNumericFormulaSpec(value);
  return spec.testCases.map((testCase) => {
    try {
      const actual = evaluateNumericFormula(spec.expression, testCase.inputs, spec.inputs.map((input) => input.id));
      return { passed: Object.is(actual, testCase.expected) || Math.abs(actual - testCase.expected) <= Math.max(1, Math.abs(testCase.expected)) * 1e-10, actual };
    } catch (error) {
      return { passed: false, error: error instanceof Error ? error.message : "Formula test failed." };
    }
  });
}

const numberPort = (id: string, name: string, required: boolean): PortDefinition => ({
  id,
  name,
  kind: "data",
  schema: { type: "number" },
  required,
});

function requiredNumber(context: ComponentExecutionContext, id: string): number {
  const value = context.inputs[id];
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Input ${id} must be a finite number.`);
  return value;
}

export function createNumericFormulaDefinition(value: unknown): ComponentDefinition {
  const spec = validateNumericFormulaSpec(value);
  const inputIds = spec.inputs.map((input) => input.id);
  const ast = parseFormula(spec.expression, new Set(inputIds));
  return {
    type: spec.type,
    version: spec.version,
    name: spec.name,
    category: "logic",
    inputs: spec.inputs.map((input) => numberPort(input.id, input.name, true)),
    outputs: [numberPort(spec.output.id, spec.output.name, false)],
    configSchema: z.object({ label: z.string().trim().min(1).max(80) }).strict(),
    defaultConfig: { label: spec.name },
    implementation: "safe-numeric-formula:v1",
    renderer: "calculation",
    formulaSpec: structuredClone(spec),
    presentation: { visibleByDefault: false, minWidth: 250, preferredWidth: 270, maxWidth: 360 },
    execute: (context) => {
      const inputs = Object.fromEntries(spec.inputs.map((input) => [input.id, requiredNumber(context, input.id)]));
      const result = evaluateExpression(ast, inputs);
      if (!Number.isFinite(result)) throw new Error("Formula result must be a finite number.");
      return { [spec.output.id]: result } as Record<string, JsonValue>;
    },
  };
}

export function registerNumericFormula(registry: ComponentRegistry, value: unknown): ComponentDefinition {
  const definition = createNumericFormulaDefinition(value);
  const existing = registry.get(definition.type, definition.version);
  if (existing) {
    if (JSON.stringify(existing.formulaSpec) === JSON.stringify(definition.formulaSpec)) return existing;
    throw new Error(`Component ${definition.type}@${definition.version} already exists with different content.`);
  }
  registry.register(definition);
  return definition;
}

export function nextFormulaVersion(registry: ComponentRegistry, type: string): string {
  const versions = registry.list().filter((definition) => definition.type === type).map((definition) => definition.version);
  if (versions.length === 0) return "1.0.0";
  const latest = versions.map((version) => version.split(".").map(Number)).sort((left, right) => {
    for (let index = 0; index < 3; index += 1) {
      if (left[index] !== right[index]) return (right[index] ?? 0) - (left[index] ?? 0);
    }
    return 0;
  })[0]!;
  return `${latest[0]}.${latest[1]}.${(latest[2] ?? 0) + 1}`;
}
