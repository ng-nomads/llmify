/**
 * A plugin with the skill of the library, to ship in the npm package or in a repository. Claude Code and Codex read the same skill;
 * each one has its own manifest and marketplace file.
 */
import type { FileMap } from '../output/write-files.js';
import type { Library } from '../library/read-library.js';
import { makeSkillFiles, readSkillName, type SkillOptions } from '../skill/make-skill-files.js';
import { writePluginReadme } from './write-plugin-readme.js';

export interface PluginOptions extends SkillOptions {
  /** A GitHub repository, `owner/repo`, for the install commands in the README. Default: the plugin is in the npm package. */
  repo?: string;
  /** The version of the plugin (default: the version of the library). */
  version?: string;
}

/** Claude Code does not accept these names. */
const RESERVED_NAME = /^(claude|anthropic|anthropics|cc-plugin)-/;

export function makePluginFiles(library: Library, options: PluginOptions = {}): FileMap {
  const name = readSkillName(library, options.name);
  if (RESERVED_NAME.test(name)) throw new Error(`The plugin name "${name}" starts with a reserved word. Give another name with --name.`);
  const manifest = { name, version: options.version ?? library.version, description: `Skill for the Angular library ${library.name}.`, ...(library.license && { license: library.license }) };
  const owner = { name: /^@([^/]+)/.exec(library.name)?.[1] ?? library.name };
  const files: FileMap = new Map([
    ['.claude-plugin/plugin.json', toJson({ ...manifest, author: owner })],
    ['.claude-plugin/marketplace.json', toJson({ name, owner, metadata: { description: manifest.description }, plugins: [{ name, source: './', description: manifest.description }] })],
    ['.codex-plugin/plugin.json', toJson({ ...manifest, skills: './skills/' })],
    ['.agents/plugins/marketplace.json', toJson(writeCodexMarketplace(name))],
    ['README.md', writePluginReadme(library, name, options.repo)],
  ]);
  for (const [file, text] of makeSkillFiles(library, { ...options, name })) files.set(`skills/${file}`, text);
  return files;
}

function writeCodexMarketplace(name: string): object {
  return {
    name,
    plugins: [{ name, source: { source: 'local', path: './' }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity' }],
  };
}

const toJson = (value: object): string => `${JSON.stringify(value, null, 2)}\n`;
