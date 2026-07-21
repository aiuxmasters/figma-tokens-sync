import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { convert } from "../src/transform.js";
import type { LocalVariablesResponse } from "../src/types.js";

const fixture: LocalVariablesResponse = JSON.parse(
  readFileSync(fileURLToPath(new URL("./fixtures/variables.json", import.meta.url)), "utf-8"),
);

describe("convert", () => {
  it("converts a COLOR variable to a hex DTCG color token, nested by name path", () => {
    const { tokens } = convert(fixture);
    expect((tokens as any).color.brand["500"]).toEqual({
      $value: "#ff0000",
      $type: "color",
      $description: "Brand red 500",
    });
  });

  it("converts a FLOAT variable to a DTCG number token", () => {
    const { tokens } = convert(fixture);
    expect((tokens as any).spacing.sm).toEqual({ $value: 4, $type: "number" });
  });

  it("preserves a variable alias as a DTCG {path} reference instead of resolving it", () => {
    const { tokens } = convert(fixture);
    expect((tokens as any).color.action.primary).toEqual({
      $value: "{color.brand.500}",
      $type: "color",
    });
  });

  it("skips a variable hidden from publishing, without a warning", () => {
    const { tokens, warnings } = convert(fixture);
    expect((tokens as any).internal?.["hidden-token"]).toBeUndefined();
    expect(warnings.some((w) => w.includes("hidden-token"))).toBe(false);
  });

  it("skips an unsupported (BOOLEAN) variable type and warns", () => {
    const { tokens, warnings } = convert(fixture);
    expect((tokens as any).internal?.["debug-flag"]).toBeUndefined();
    expect(warnings.some((w) => w.includes("debug-flag") && w.includes("BOOLEAN"))).toBe(true);
  });

  it("pulls a named mode instead of the collection default when modeName is given", () => {
    const withMode: LocalVariablesResponse = JSON.parse(JSON.stringify(fixture));
    withMode.meta.variableCollections["VariableCollectionId:1:1"].modes.push({ modeId: "1:1", name: "Dark" });
    withMode.meta.variables["VariableID:1:1"].valuesByMode["1:1"] = { r: 0, g: 0, b: 1, a: 1 };

    const { tokens } = convert(withMode, { modeName: "Dark" });
    expect((tokens as any).color.brand["500"].$value).toBe("#0000ff");
  });

  it("warns and skips when the requested mode doesn't exist on a collection", () => {
    const { warnings } = convert(fixture, { modeName: "Nonexistent" });
    expect(warnings.some((w) => w.includes('No mode "Nonexistent"'))).toBe(true);
  });
});
