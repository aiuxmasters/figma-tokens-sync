import type { LocalVariablesResponse } from "./types.js";

export type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Fetches a file's local Variables (collections + variables) from the Figma REST API.
 * Requires an Enterprise-plan Figma file and a personal access token with the
 * `file_variables:read` scope — see https://www.figma.com/developers/api#variables.
 */
export async function fetchLocalVariables(
  fileKey: string,
  token: string,
  fetchImpl: FetchImpl = fetch,
): Promise<LocalVariablesResponse> {
  const response = await fetchImpl(`https://api.figma.com/v1/files/${fileKey}/variables/local`, {
    headers: { "X-Figma-Token": token },
  });

  if (!response.ok) {
    throw new Error(`Figma API request failed: ${response.status} ${response.statusText}`);
  }

  const body = (await response.json()) as LocalVariablesResponse;
  if (body.error) {
    throw new Error(`Figma API returned an error (status ${body.status})`);
  }

  return body;
}
