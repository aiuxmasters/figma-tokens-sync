import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { fetchLocalVariables } from "../src/client.js";

const fixtureText = readFileSync(fileURLToPath(new URL("./fixtures/variables.json", import.meta.url)), "utf-8");

describe("fetchLocalVariables", () => {
  it("calls the correct Figma endpoint with the token header and returns the parsed body", async () => {
    const mockFetch = vi.fn(async () => new Response(fixtureText, { status: 200 }));

    const result = await fetchLocalVariables("abc123", "figd_test-token", mockFetch);

    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.figma.com/v1/files/abc123/variables/local",
      expect.objectContaining({ headers: { "X-Figma-Token": "figd_test-token" } }),
    );
    expect(result.meta.variables["VariableID:1:1"].name).toBe("color/brand/500");
  });

  it("throws a descriptive error on a non-OK HTTP response", async () => {
    const mockFetch = vi.fn(async () => new Response("", { status: 403, statusText: "Forbidden" }));

    await expect(fetchLocalVariables("abc123", "bad-token", mockFetch)).rejects.toThrow(/403/);
  });

  it("throws when the Figma API body reports an error", async () => {
    const mockFetch = vi.fn(
      async () => new Response(JSON.stringify({ status: 400, error: true, meta: {} }), { status: 200 }),
    );

    await expect(fetchLocalVariables("abc123", "token", mockFetch)).rejects.toThrow(/error/i);
  });
});
