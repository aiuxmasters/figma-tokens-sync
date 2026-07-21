# figma-tokens-sync

Pulls a Figma file's local [Variables](https://www.figma.com/developers/api#variables) into a
[DTCG](https://tr.designtokens.org/format/) design-tokens JSON file — the same format
[`token-sync`](https://github.com/aiuxmasters/token-sync) reads, so the two compose directly:

```bash
figma-tokens-sync pull --file <fileKey> --output tokens.json
npx token-sync build --input tokens.json --output ./dist --formats css,ts,tailwind
```

## Requires

- A Figma file on an **Enterprise plan** (the Variables REST API is Enterprise-only) — for Styles-based
  files on other plans, this tool doesn't apply yet.
- A personal access token with the `file_variables:read` scope.

## Usage

```bash
export FIGMA_TOKEN=figd_...
figma-tokens-sync pull --file <fileKey> --output tokens.json
```

| Flag | Description | Default |
|---|---|---|
| `-f, --file <fileKey>` | Figma file key, from the file's URL | *required* |
| `-t, --token <token>` | Figma personal access token | `$FIGMA_TOKEN` |
| `-m, --mode <name>` | Mode name to pull per collection | each collection's default mode |
| `-o, --output <path>` | Where to write the tokens JSON | *required* |

## What it does

- Splits each variable's name on `/` into a nested token path — `color/brand/500` becomes
  `{ color: { brand: { "500": { $value, $type } } } }`.
- Maps Figma's `resolvedType` to a DTCG `$type`: `COLOR` → `color` (converted from Figma's 0–1 float RGBA
  to a hex string), `FLOAT` → `number`, `STRING` → `string`.
- **Preserves variable aliases as token references** (`{color.brand.500}`) instead of resolving them to a
  literal — so if variable A points at variable B in Figma, the generated token for A does too, and
  `token-sync`'s own alias resolution runs on the combined file.
- Skips variables hidden from publishing silently; skips unsupported types (`BOOLEAN` — there's no
  meaningful CSS custom property for it) with a warning printed to stderr.

## Known limitations

- **One mode per run.** Figma's per-collection modes (e.g. Light/Dark) aren't flattened into multiple
  token sets — pull once per mode name and merge/diff the outputs if you need theming.
- **`FLOAT` has no unit.** A spacing variable comes out as `{ "$value": 4, "$type": "number" }`, not
  `"4px"` — Figma doesn't carry a unit on numeric variables, so you'll want a `$type`-aware step (or a
  manual pass) if you need `px`/`rem` suffixes downstream.
- Not yet validated against a live Enterprise Figma file — `client.ts`/`transform.ts` are tested against
  a fixture built from Figma's documented response shape (see `test/fixtures/variables.json`). If you hit
  a shape mismatch against a real file, please open an issue with a redacted sample.

## Programmatic API

```ts
import { fetchLocalVariables, convert } from "@aiuxmasters/figma-tokens-sync";

const response = await fetchLocalVariables(fileKey, token);
const { tokens, warnings } = convert(response, { modeName: "Dark" });
```

## Development

```bash
npm install
npm test        # transform.ts logic against a realistic fixture + client.ts against a mocked fetch
npm run build
```

## License

MIT — see [LICENSE](./LICENSE).
