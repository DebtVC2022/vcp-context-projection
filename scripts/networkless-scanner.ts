import * as ts from "typescript-compiler-api";

export interface ScannableSource {
  path: string;
  content: string;
}

export interface ScannablePackage {
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  bundleDependencies?: readonly string[] | boolean;
  bundledDependencies?: readonly string[] | boolean;
  devDependencies?: Record<string, string>;
}

export interface NetworkCapabilityViolation {
  path: string;
  capability: string;
  detail: string;
}

export const RELEASE_EXECUTABLE_ROOTS = [
  "src",
  "examples",
  "benchmarks",
] as const;

const RUNTIME_DEPENDENCY_FIELDS = [
  "dependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

const BUNDLED_DEPENDENCY_FIELDS = [
  "bundleDependencies",
  "bundledDependencies",
] as const;

const FORBIDDEN_MODULES = new Set([
  "child_process",
  "dgram",
  "dns",
  "http",
  "http2",
  "https",
  "net",
  "tls",
  "undici",
]);

const APPROVED_MODULES = new Set([
  "node:crypto",
  "node:fs/promises",
  "node:path",
  "node:sqlite",
  "node:url",
]);

const AMBIENT_NETWORK_NAMES = new Set([
  "EventSource",
  "WebSocket",
  "XMLHttpRequest",
  "fetch",
  "sendBeacon",
]);

const RUNTIME_DISCOVERY_NAMES = new Set([
  "Function",
  "Proxy",
  "Reflect",
  "WebAssembly",
  "eval",
  "global",
  "globalThis",
  "process",
  "self",
  "window",
]);

function moduleViolation(
  sourcePath: string,
  specifier: string,
): NetworkCapabilityViolation | undefined {
  const normalized = specifier.startsWith("node:")
    ? specifier.slice("node:".length)
    : specifier;
  const root = normalized.split("/")[0];
  if (root !== undefined && FORBIDDEN_MODULES.has(root)) {
    return {
      path: sourcePath,
      capability: "network-module",
      detail: specifier,
    };
  }
  if (
    !specifier.startsWith("./") &&
    !specifier.startsWith("../") &&
    !APPROVED_MODULES.has(specifier)
  ) {
    return {
      path: sourcePath,
      capability: "unapproved-module",
      detail: specifier,
    };
  }
  return undefined;
}

function constantString(expression: ts.Expression): string | undefined {
  if (
    ts.isStringLiteral(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression)
  ) {
    return expression.text;
  }
  if (
    ts.isBinaryExpression(expression) &&
    expression.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = constantString(expression.left);
    const right = constantString(expression.right);
    return left === undefined || right === undefined ? undefined : left + right;
  }
  return undefined;
}

function syntaxViolations(
  source: ScannableSource,
  sourceFile: ts.SourceFile,
): NetworkCapabilityViolation[] {
  const diagnostics = (
    sourceFile as ts.SourceFile & {
      parseDiagnostics: readonly ts.Diagnostic[];
    }
  ).parseDiagnostics;
  return diagnostics.map((diagnostic) => ({
    path: source.path,
    capability: "syntax-error",
    detail: ts.flattenDiagnosticMessageText(diagnostic.messageText, " "),
  }));
}

function scanSource(source: ScannableSource): NetworkCapabilityViolation[] {
  const sourceFile = ts.createSourceFile(
    source.path,
    source.content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const violations = syntaxViolations(source, sourceFile);

  function inspectModule(specifier: ts.Expression | undefined): void {
    if (specifier === undefined || !ts.isStringLiteral(specifier)) {
      return;
    }
    const violation = moduleViolation(source.path, specifier.text);
    if (violation !== undefined) {
      violations.push(violation);
    }
  }

  function visit(node: ts.Node): void {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      inspectModule(node.moduleSpecifier);
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      inspectModule(node.moduleReference.expression);
    }

    if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        violations.push({
          path: source.path,
          capability: "dynamic-module-loader",
          detail: "import",
        });
      } else if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === "require"
      ) {
        violations.push({
          path: source.path,
          capability: "dynamic-module-loader",
          detail: "require",
        });
      }
    }

    if (ts.isIdentifier(node)) {
      if (node.text === "require") {
        violations.push({
          path: source.path,
          capability: "dynamic-module-loader",
          detail: "require",
        });
      } else if (AMBIENT_NETWORK_NAMES.has(node.text)) {
        violations.push({
          path: source.path,
          capability: "ambient-network-api",
          detail: node.text,
        });
      } else if (
        RUNTIME_DISCOVERY_NAMES.has(node.text) &&
        !(
          node.text === "process" &&
          ts.isPropertyAccessExpression(node.parent) &&
          node.parent.expression === node &&
          node.parent.name.text === "argv"
        )
      ) {
        violations.push({
          path: source.path,
          capability: "runtime-capability-discovery",
          detail: node.text,
        });
      }
    }

    if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === "constructor"
    ) {
      violations.push({
        path: source.path,
        capability: "runtime-capability-discovery",
        detail: ".constructor",
      });
    }

    if (ts.isElementAccessExpression(node) && node.argumentExpression) {
      const propertyName = constantString(node.argumentExpression);
      if (propertyName !== undefined) {
        violations.push({
          path: source.path,
          capability: "computed-capability-access",
          detail: propertyName,
        });
      }
    }

    if (ts.isTemplateExpression(node)) {
      violations.push({
        path: source.path,
        capability: "runtime-capability-discovery",
        detail: "template-interpolation",
      });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return violations;
}

function compareViolation(
  left: NetworkCapabilityViolation,
  right: NetworkCapabilityViolation,
): number {
  return (
    left.path.localeCompare(right.path) ||
    left.capability.localeCompare(right.capability) ||
    left.detail.localeCompare(right.detail)
  );
}

export function scanNetworkCapabilities(
  files: ScannableSource[],
  manifest: ScannablePackage,
): NetworkCapabilityViolation[] {
  const violations = files.flatMap(scanSource);
  for (const field of RUNTIME_DEPENDENCY_FIELDS) {
    for (const [name, version] of Object.entries(manifest[field] ?? {})) {
      violations.push({
        path: "package.json",
        capability: "runtime-dependency",
        detail: field + ":" + name + "@" + version,
      });
    }
  }
  for (const field of BUNDLED_DEPENDENCY_FIELDS) {
    const bundled = manifest[field];
    const names = Array.isArray(bundled)
      ? bundled
      : bundled === true
        ? ["*"]
        : [];
    for (const name of names) {
      violations.push({
        path: "package.json",
        capability: "runtime-dependency",
        detail: field + ":" + name,
      });
    }
  }
  const unique = new Map(
    violations.map((violation) => [
      [violation.path, violation.capability, violation.detail].join("\u0000"),
      violation,
    ]),
  );
  return [...unique.values()].sort(compareViolation);
}
