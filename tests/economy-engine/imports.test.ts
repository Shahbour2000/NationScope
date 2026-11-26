import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Guards against a deploy that fails with "Module not found": every import in the Economy Engine's files must
 *  1. resolve to a real file (with the exact filename CASE: Windows/macOS hide case mistakes that Linux/Vercel reports), and
 *  2. when this is a git work tree, be tracked by git (a file that exists locally but was never committed breaks the remote build).
 */
const ROOTS = ["src/features/economy-engine", "src/app/economy/engine", "src/app/api/economy", "tests/economy-engine", "scripts"];
const EXT = [".ts", ".tsx", ".mjs", ".d.mts", ".js", ".css", ".json"];

const walk = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir).flatMap((n) => { const p = path.posix.join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
const files = ROOTS.flatMap(walk).filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !f.endsWith(".d.mts"));
const specs = (src: string): string[] => [...src.matchAll(/(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|vi\.doMock\(\s*["']([^"']+)["']/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]!).filter(Boolean);

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.posix.join("src", spec.slice(2)) : spec.startsWith(".") ? path.posix.join(path.posix.dirname(from), spec) : null;
  if (base === null) return null; // a package
  const candidates = [base, ...EXT.map((e) => base + e), ...EXT.map((e) => path.posix.join(base, "index" + e))];
  for (const c of candidates) if (existsSync(c) && statSync(c).isFile() && caseExact(c)) return c;
  return "";
}
/** True only if every path segment matches the real directory entry exactly (case-sensitive on any OS). */
function caseExact(p: string): boolean {
  const parts = p.split("/"); let cur = "";
  for (const part of parts) { const real = readdirSync(cur || ".").includes(part); if (!real) return false; cur = cur ? `${cur}/${part}` : part; }
  return true;
}
const tracked = ((): Set<string> | null => { try { return new Set(execFileSync("git", ["ls-files"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean)); } catch { return null; } })();

describe("every import of the Economy Engine resolves", () => {
  it("scans a meaningful number of files", () => { expect(files.length).toBeGreaterThan(20); });
  it("each import points to an existing file with the exact filename case", () => {
    const bad: string[] = [];
    for (const f of files) for (const s of specs(readFileSync(f, "utf8"))) { const r = resolve(f, s); if (r === "") bad.push(`${f} -> ${s}`); }
    expect(bad).toEqual([]);
  });
  it.skipIf(tracked === null || tracked.size === 0)("each imported file is tracked by git, so a remote build can see it", () => {
    const missing: string[] = [];
    for (const f of files) { if (!tracked!.has(f)) missing.push(`${f} is not tracked`); for (const s of specs(readFileSync(f, "utf8"))) { const r = resolve(f, s); if (r && !tracked!.has(r)) missing.push(`${f} -> ${r} is not tracked`); } }
    expect(missing).toEqual([]);
  });
});

describe("the player search module and its route", () => {
  it("exports exactly what the route needs", async () => {
    const m = await import("@/features/economy-engine/data/players");
    for (const name of ["mapSearchPlayers", "normalizeQuery", "rankHits"]) expect(typeof (m as Record<string, unknown>)[name]).toBe("function");
  });
  it("the route imports those names from that exact module path", () => {
    const src = readFileSync("src/app/api/economy/players/route.ts", "utf8");
    expect(src).toMatch(/import\s*\{[^}]*mapSearchPlayers[^}]*normalizeQuery[^}]*rankHits[^}]*\}\s*from\s*"@\/features\/economy-engine\/data\/players"/);
    expect(existsSync("src/features/economy-engine/data/players.ts")).toBe(true);
  });
});
