/** Reads the command line. */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

export const COMMANDS = ['llms', 'skill', 'plugin', 'check', 'help', 'version'] as const;
export type CommandName = (typeof COMMANDS)[number];

const CLI_FLAGS = {
  package: { type: 'string', short: 'p' },
  dist: { type: 'string' },
  root: { type: 'string' },
  docs: { type: 'string', multiple: true },
  include: { type: 'string', multiple: true },
  exclude: { type: 'string', multiple: true },
  out: { type: 'string', short: 'o' },
  name: { type: 'string' },
  instructions: { type: 'string' },
  'use-when': { type: 'string' },
  'base-url': { type: 'string' },
  repo: { type: 'string' },
  'plugin-version': { type: 'string' },
  agents: { type: 'string', multiple: true },
  'plugin-package': { type: 'string' },
  'well-known': { type: 'string' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const;

export function readCliOptions(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, strict: true, options: CLI_FLAGS });
  const [first = 'help', target, extra] = positionals;
  if (!(COMMANDS as readonly string[]).includes(first)) throw new Error(`Unknown command "${first}". Run "llmify help".`);
  const unexpected = first === 'check' ? extra : target;
  if (unexpected) throw new Error(`Unexpected argument "${unexpected}".`);
  const command: CommandName = values.version ? 'version' : values.help ? 'help' : (first as CommandName);
  return { ...values, command, target };
}

export type CliOptions = ReturnType<typeof readCliOptions>;

export function readLlmifyVersion(): string {
  const text = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  return (JSON.parse(text) as { version: string }).version;
}

export const HELP_TEXT = `llmify: llms.txt files, an agent skill and a plugin for any Angular library.

Usage:
  llmify llms   (--package <name> | --dist <dir>) [--out llms] [--base-url <url>]
      Write llms.txt, llms-full.txt and one Markdown page per exported item.
  llmify skill  (--package <name> | --dist <dir>) [--out skills] [--name <skill>]
      Write one agent skill for the library. For a project: --out .claude/skills or --out .agents/skills.
  llmify plugin (--package <name> | --dist <dir>) [--out plugin] [--repo <owner/repo>]
      Write a plugin with the skill, for Claude Code, Codex and Mistral Vibe. To ship it in the npm package: --out <dist>/plugin.
  llmify check  [<folder> | <url>]
      Check an llms.txt folder (default: llms) or a page of a live site.

Options:
  -p, --package <name>     Installed package to read from node_modules.
  --dist <dir>             A built package folder (with package.json) instead of --package.
  --root <dir>             Folder to search node_modules from (default: current folder).
  --docs <dir>             Folder with Storybook, Compodoc or neo-docs data. Repeatable.
  --exclude <pattern>      Leave out items: class, selector, file name, import path or kind:pipe. Repeatable.
                           Use * for any text and a comma between patterns: --exclude "*Dialog*,kind:service"
  --include <pattern>      Keep only these items. Same patterns. --exclude wins.
  -o, --out <dir>          Output folder.
  --instructions <file>    Markdown of the library team: rules for themes, forms, and so on.
  --use-when <text>        More words for the skill description, so that agents pick the skill without /name.
                           Example: --use-when "Also for the Acme design system (ADS) and the old aal-* components."
  --name <name>            Name of the skill and the plugin (default: @acme/ui -> acme-ui).
  --plugin-version <v>     Version of the plugin (default: the version of the library).
  --agents <list>          Agents of the plugin: claude, codex, vibe (default: all). Example: --agents claude,vibe
  --plugin-package <name>  The npm package that ships the plugin, when it is not the library (for example @acme/ui-ai).
                           Also writes its package.json, with a peer dependency on the library.
  --well-known <dir>       skill, plugin: also write the skill for \`npx skills add <your domain>\`, in
                           <dir>/.well-known/agent-skills/. <dir> is the folder that your docs site publishes.
  -h, --help               Show this help.
  -v, --version            Show the version.`;
