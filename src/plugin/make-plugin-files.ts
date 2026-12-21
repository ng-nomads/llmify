/**
 * A plugin with the skill of the library, to ship in the npm package or in a repository. Claude Code, Codex and Mistral Vibe read the same skill.
 *
 * - `plugin.json` (Agent Plugins, https://agent-plugins.org) is the portable manifest. Codex and Vibe read it, and new agents will.
 * - `.claude-plugin/` is for Claude Code, which reads only its own manifest.
 * - `.codex-plugin/` is the fallback for Codex versions before the portable manifest.
 *
 * Only the files of the chosen agents are written.
 */
import type { FileMap } from '../output/write-files.js';
import type { Library } from '../library/read-library.js';
import { makeSkillFiles, readSkillName, type SkillOptions } from '../skill/make-skill-files.js';
import { writePluginReadme } from './write-plugin-readme.js';

/** The agents that can read the plugin. */
export const AGENTS = ['claude', 'codex', 'vibe'] as const;
export type Agent = (typeof AGENTS)[number];

export interface PluginOptions extends SkillOptions {
  /** A GitHub repository, `owner/repo`, for the install commands in the README. Default: the plugin is in the npm package. */
  repo?: string;
  /** The version of the plugin (default: the version of the library). */
  version?: string;
  /** The agents to write manifests for (default: all). */
  agents?: readonly Agent[];
  /** The npm package that carries the plugin in its `plugin` folder, when it is not the library, for example `@acme/ui-ai`. */
  pluginPackage?: string;
}

interface Manifest { name: string; version: string; description: string; license?: string }

/** Claude Code does not accept these names. */
const RESERVED_NAME = /^(claude|anthropic|anthropics|cc-plugin)-/;
/** Agent Plugins 1.0: Vibe accepts only this version, and the Codex docs use it. Change it here when the agents accept a newer one. */
const AGENT_PLUGINS_SCHEMA = 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json';

export function makePluginFiles(library: Library, options: PluginOptions = {}): FileMap {
  const name = readSkillName(library, options.name);
  if (RESERVED_NAME.test(name)) throw new Error(`The plugin name "${name}" starts with a reserved word. Give another name with --name.`);
  const agents = options.agents?.length ? options.agents : AGENTS;
  const manifest: Manifest = { name, version: options.version ?? library.version, description: `Skill for the Angular library ${library.name}.`, ...(library.license && { license: library.license }) };
  const files: FileMap = new Map();
  for (const agent of AGENTS) if (agents.includes(agent)) for (const [file, text] of MANIFESTS[agent](manifest, readOwner(library))) files.set(file, text);
  files.set('README.md', writePluginReadme(library, name, { repo: options.repo, agents, pluginPackage: options.pluginPackage }));
  for (const [file, text] of makeSkillFiles(library, { ...options, name })) files.set(`skills/${file}`, text);
  return files;
}

/** Reads `--agents claude,vibe`. */
export function readAgents(values: string[] | undefined): Agent[] | undefined {
  const agents = values?.flatMap((value) => value.split(',')).map((agent) => agent.trim().toLowerCase()).filter(Boolean);
  const unknown = agents?.find((agent) => !(AGENTS as readonly string[]).includes(agent));
  if (unknown) throw new Error(`Unknown agent "${unknown}". Use ${AGENTS.join(', ')}.`);
  return agents as Agent[] | undefined;
}

const readOwner = (library: Library) => ({ name: /^@([^/]+)/.exec(library.name)?.[1] ?? library.name });

type Owner = ReturnType<typeof readOwner>;

const MANIFESTS: Record<Agent, (manifest: Manifest, owner: Owner) => Array<[string, string]>> = {
  claude: (manifest, owner) => [
    ['.claude-plugin/plugin.json', toJson({ ...manifest, author: owner })],
    ['.claude-plugin/marketplace.json', toJson({ name: manifest.name, owner, metadata: { description: manifest.description }, plugins: [{ name: manifest.name, source: './', description: manifest.description }] })],
  ],
  codex: (manifest, owner) => [
    writePortableManifest(manifest, owner),
    ['.codex-plugin/plugin.json', toJson({ ...manifest, skills: './skills/' })],
    ['.agents/plugins/marketplace.json', toJson(writeCodexMarketplace(manifest.name))],
  ],
  vibe: (manifest, owner) => [writePortableManifest(manifest, owner)],
};

const writePortableManifest = (manifest: Manifest, owner: Owner): [string, string] => ['plugin.json', toJson({ $schema: AGENT_PLUGINS_SCHEMA, ...manifest, author: owner })];

function writeCodexMarketplace(name: string): object {
  return {
    name,
    plugins: [{ name, source: { source: 'local', path: './' }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity' }],
  };
}

const toJson = (value: object): string => `${JSON.stringify(value, null, 2)}\n`;
