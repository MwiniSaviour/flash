/**
 * Resolves the app's "@/..." alias when Node runs TypeScript fixtures directly.
 * Used by the seed generator; the app itself uses the tsconfig paths mapping.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const sourceRoot = new URL("../src/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  const isAlias = specifier.startsWith("@/");
  const isRelative = specifier.startsWith(".") && context.parentURL?.endsWith(".ts");
  if (!isAlias && !isRelative) return nextResolve(specifier, context);

  const url = isAlias
    ? new URL(specifier.slice(2), sourceRoot)
    : new URL(specifier, context.parentURL);
  const base = fileURLToPath(url);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`];
  const file = candidates.find((candidate) => existsSync(candidate)) ?? base;
  return nextResolve(new URL(`file://${file}`).href, context);
}
