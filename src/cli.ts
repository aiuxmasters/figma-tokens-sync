#!/usr/bin/env node
import { Command } from "commander";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fetchLocalVariables } from "./client.js";
import { convert } from "./transform.js";

const program = new Command();

program
  .name("figma-tokens-sync")
  .description("Pull a Figma file's local Variables into a DTCG design-tokens JSON file");

program
  .command("pull")
  .description("Fetch variables from a Figma file and write them as DTCG tokens")
  .requiredOption("-f, --file <fileKey>", "Figma file key (from the file URL)")
  .option("-t, --token <token>", "Figma personal access token (defaults to $FIGMA_TOKEN)")
  .option("-m, --mode <name>", "Mode name to pull per collection (defaults to each collection's default mode)")
  .requiredOption("-o, --output <path>", "Where to write the DTCG tokens JSON file")
  .action(async (opts: { file: string; token?: string; mode?: string; output: string }) => {
    const token = opts.token ?? process.env.FIGMA_TOKEN;
    if (!token) {
      console.error("No Figma token provided — pass --token or set $FIGMA_TOKEN.");
      process.exitCode = 1;
      return;
    }

    try {
      const response = await fetchLocalVariables(opts.file, token);
      const { tokens, warnings } = convert(response, { modeName: opts.mode });

      for (const warning of warnings) {
        console.warn(`warning: ${warning}`);
      }

      mkdirSync(dirname(opts.output), { recursive: true });
      writeFileSync(opts.output, `${JSON.stringify(tokens, null, 2)}\n`);
      console.log(`wrote ${opts.output}`);
    } catch (err) {
      console.error((err as Error).message);
      process.exitCode = 1;
    }
  });

program.parse();
