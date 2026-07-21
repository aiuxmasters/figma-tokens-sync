import { isRgba, isVariableAlias, type FigmaVariable, type LocalVariablesResponse } from "./types.js";

// Same shape as @aiuxmasters/token-sync's `TokenTree` — DTCG format — so the
// output of `convert()` can be written straight to a file and read by
// token-sync's `build` command.
export type TokenTree = Record<string, unknown>;

export interface ConvertOptions {
  /** Mode name to pull values from, per collection. Defaults to each collection's default mode. */
  modeName?: string;
}

export interface ConvertResult {
  tokens: TokenTree;
  /** Variables skipped (unsupported type) or paths that collided, with a reason. */
  warnings: string[];
}

function rgbaToHex({ r, g, b, a }: { r: number; g: number; b: number; a: number }): string {
  const byte = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 255)
    .toString(16)
    .padStart(2, "0");
  const hex = `#${byte(r)}${byte(g)}${byte(b)}`;
  return a >= 1 ? hex : `${hex}${byte(a)}`;
}

const RESOLVED_TYPE_TO_DTCG: Record<string, string> = {
  COLOR: "color",
  FLOAT: "number",
  STRING: "string",
};

function setPath(tree: TokenTree, path: string[], leaf: Record<string, unknown>, warnings: string[]): void {
  let cursor: Record<string, unknown> = tree;
  for (const segment of path.slice(0, -1)) {
    const next = cursor[segment];
    if (typeof next !== "object" || next === null) {
      cursor[segment] = {};
    }
    cursor = cursor[segment] as Record<string, unknown>;
  }
  const key = path[path.length - 1];
  if (key in cursor) {
    warnings.push(`Path "${path.join(".")}" was produced by more than one variable — last one wins.`);
  }
  cursor[key] = leaf;
}

/**
 * Converts a Figma `variables/local` API response into a DTCG token tree.
 *
 * Variable names are expected to use `/` as a path separator (Figma's own convention for
 * organizing variables, e.g. `color/brand/500`) — each segment becomes a nesting level.
 * Variable *aliases* (one variable pointing at another) are preserved as DTCG
 * `{group.path}` references rather than resolved to a literal value, so token-sync's own
 * alias resolution runs on the combined output.
 *
 * Scope: pulls a single mode's values per collection (see `ConvertOptions.modeName`).
 * Figma's per-mode theming (e.g. Light/Dark) isn't flattened into DTCG's `$extensions`
 * dimensions yet — run this once per mode and diff/merge the outputs if you need multiple.
 */
export function convert(response: LocalVariablesResponse, options: ConvertOptions = {}): ConvertResult {
  const { variables, variableCollections } = response.meta;
  const warnings: string[] = [];
  const tree: TokenTree = {};

  // path.join(".") for a variable id -> used to build alias reference strings
  const pathById = new Map<string, string[]>();
  for (const variable of Object.values(variables)) {
    pathById.set(variable.id, variable.name.split("/"));
  }

  for (const variable of Object.values(variables)) {
    if (variable.hiddenFromPublishing) continue;

    const collection = variableCollections[variable.variableCollectionId];
    if (!collection) {
      warnings.push(`Variable "${variable.name}" references an unknown collection — skipped.`);
      continue;
    }

    const mode = options.modeName
      ? collection.modes.find((m) => m.name === options.modeName)
      : collection.modes.find((m) => m.modeId === collection.defaultModeId);

    if (!mode) {
      warnings.push(`No mode "${options.modeName ?? "(default)"}" in collection "${collection.name}" — skipped "${variable.name}".`);
      continue;
    }

    const rawValue = variable.valuesByMode[mode.modeId];
    if (rawValue === undefined) {
      warnings.push(`Variable "${variable.name}" has no value for mode "${mode.name}" — skipped.`);
      continue;
    }

    const path = variable.name.split("/");
    const dtcgType = RESOLVED_TYPE_TO_DTCG[variable.resolvedType];

    if (isVariableAlias(rawValue)) {
      const targetPath = pathById.get(rawValue.id);
      if (!targetPath) {
        warnings.push(`Variable "${variable.name}" aliases an unknown variable id — skipped.`);
        continue;
      }
      setPath(
        tree,
        path,
        {
          $value: `{${targetPath.join(".")}}`,
          ...(dtcgType ? { $type: dtcgType } : {}),
          ...(variable.description ? { $description: variable.description } : {}),
        },
        warnings,
      );
      continue;
    }

    if (!dtcgType) {
      warnings.push(`Variable "${variable.name}" has unsupported type "${variable.resolvedType}" — skipped.`);
      continue;
    }

    const value = isRgba(rawValue) ? rgbaToHex(rawValue) : (rawValue as string | number);

    setPath(
      tree,
      path,
      {
        $value: value,
        $type: dtcgType,
        ...(variable.description ? { $description: variable.description } : {}),
      },
      warnings,
    );
  }

  return { tokens: tree, warnings };
}

export type { FigmaVariable };
