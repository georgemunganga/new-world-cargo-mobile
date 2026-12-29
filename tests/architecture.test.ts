import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import routes from "./customer-routes.json";

const allowed: Record<string, string[]> = {
  app: ["bootstrap", "features"],
  bootstrap: ["bootstrap", "features", "shared", "infrastructure", "domain"],
  features: ["features", "shared", "infrastructure", "domain"],
  shared: ["shared"],
  infrastructure: ["infrastructure", "domain"],
  domain: ["domain"],
};
const files = fs
  .readdirSync("src", { recursive: true })
  .map((file) => "src/" + String(file).replaceAll("\\", "/"))
  .filter((file) => /\.tsx?$/.test(file));
const paths = new Set(files);
const read = (file: string) => fs.readFileSync(file, "utf8");

it("keeps Expo Router paths and screen bindings stable", () => {
  for (const old of [
    "app",
    "lib",
    "ui",
    "hooks",
    "stores",
    "constants",
    "features",
    "types",
  ]) {
    expect(fs.existsSync(old), old).toBe(false);
  }
  const entries = files
    .filter((file) => file.startsWith("src/app/"))
    .map((file) => file.slice(8));
  expect(entries.sort()).toEqual(Object.keys(routes).sort());
  for (const [file, target] of Object.entries(routes)) {
    const entry = read("src/app/" + file);
    expect(entry, file).toContain('from "' + target + '"');
    expect(entry, file).toMatch(/export\s*\{\s*default/);
  }
  expect(read("src/app/_layout.tsx")).toContain("ErrorBoundary");
});

it("checks source dependencies and runtime cycles including platform variants", () => {
  const graph = new Map<string, Set<string>>();
  for (const file of files) {
    const layer = file.split("/")[1];
    const edges = new Set<string>();
    graph.set(file, edges);
    if (!Object.hasOwn(allowed, layer))
      throw Error("Unclassified source " + file);
    function record(spec: string, typeOnly = false) {
      const where = file + " imports " + spec;
      if (!spec.startsWith("@/") && !spec.startsWith(".")) {
        if (layer === "domain") throw Error(where);
        return;
      }
      const base = spec.startsWith("@/")
        ? spec.slice(2)
        : path.posix.join(path.posix.dirname(file), spec);
      if (base.startsWith("assets/") || base === "global.css") {
        if (layer === "domain" || !fs.existsSync(base)) throw Error(where);
        return;
      }
      if (base === "theme.config" && layer === "shared") return;
      if (base === "server/routers" && typeOnly && layer === "infrastructure")
        return;
      const targets = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
        .map((s) => base + s)
        .filter((p) => paths.has(p));
      if (!targets.length) throw Error("Unresolved " + where);
      if (!allowed[layer].includes(base.split("/")[1])) throw Error(where);
      if (typeOnly) return;
      for (const target of targets) {
        edges.add(target);
        for (const platform of ["native", "android", "ios", "web"]) {
          const variant = target.replace(/(\.tsx?)$/, "." + platform + "$1");
          if (paths.has(variant)) edges.add(variant);
        }
      }
    }
    function visit(node: ts.Node) {
      if (
        ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        record(node.moduleSpecifier.text, node.importClause?.isTypeOnly);
      } else if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        record(node.moduleSpecifier.text, node.isTypeOnly);
      } else if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) &&
            node.expression.text === "require"))
      ) {
        const spec = node.arguments[0];
        if (spec && ts.isStringLiteral(spec)) record(spec.text);
      }
      ts.forEachChild(node, visit);
    }
    visit(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest));
  }
  const finished = new Set<string>();
  function walk(file: string, stack: string[]) {
    if (finished.has(file)) return;
    if (stack.includes(file))
      throw Error("Cycle " + [...stack, file].join(" -> "));
    for (const target of graph.get(file) ?? []) walk(target, [...stack, file]);
    finished.add(file);
  }
  for (const file of files) walk(file, []);
});

it("protects customer work and excludes simulation tools while keeping guest tracking", () => {
  const layout = read("src/bootstrap/RootLayout.tsx");
  const blocks = Array.from(
    layout.matchAll(
      /<Stack\.Protected guard=\{([^}]+)\}>([\s\S]*?)<\/Stack\.Protected>/g,
    ),
  );
  const names = (guard: string) =>
    new Set(
      Array.from(
        (blocks.find((b) => b[1] === guard)?.[2] ?? "").matchAll(
          /name="([^"]+)"/g,
        ),
        (m) => m[1],
      ),
    );
  const locked = names("Boolean(customer)"),
    disabled = names("false");
  for (const file of Object.keys(routes)) {
    if (
      file.startsWith("auth/") ||
      file.startsWith("account/legal/") ||
      file.startsWith("tracking/") ||
      [
        "index.tsx",
        "_layout.tsx",
        "startup.tsx",
        "account/about.tsx",
        "support.tsx",
      ].includes(file)
    )
      continue;
    const name = file.startsWith("(tabs)/") ? "(tabs)" : file.slice(0, -4);
    expect(
      (name.startsWith("dev/") || name === "bills/payment-states"
        ? disabled
        : locked
      ).has(name),
      name,
    ).toBe(true);
  }
  expect(locked.has("tracking/index")).toBe(false);
});
