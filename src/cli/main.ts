#!/usr/bin/env node
/** The `llmify` command. */
import { HELP_TEXT, readCliOptions, readLlmifyVersion } from './read-cli-options.js';
import { runCheck } from './run-check.js';
import { runMake } from './run-make.js';

async function main(): Promise<string> {
  const options = readCliOptions(process.argv.slice(2));
  if (options.command === 'help') return HELP_TEXT;
  if (options.command === 'version') return readLlmifyVersion();
  if (options.command !== 'check') return runMake(options.command, options);
  const { text, hasErrors } = await runCheck(options.target);
  process.exitCode = hasErrors ? 1 : 0;
  return text;
}

main().then(
  (text) => process.stdout.write(`${text}\n`),
  (error: unknown) => {
    process.stderr.write(`llmify: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
