/** The commands `llms`, `skill` and `plugin`: read the library, make the files, write them. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readLibrary, type Library } from '../library/read-library.js';
import { makeLlmsFiles } from '../llms/make-llms-files.js';
import { writeFiles, type FileMap } from '../output/write-files.js';
import { makePluginFiles, readAgents } from '../plugin/make-plugin-files.js';
import { makeSkillFiles } from '../skill/make-skill-files.js';
import { formatCost, measureSkill } from '../skill/measure-skill.js';
import type { CliOptions } from './read-cli-options.js';

export type MakeCommand = 'llms' | 'skill' | 'plugin';

const DEFAULT_OUT: Record<MakeCommand, string> = { llms: 'llms', skill: 'skills', plugin: 'plugin' };

export function runMake(command: MakeCommand, options: CliOptions): string {
  if (!options.package === !options.dist) throw new Error('Give one of --package <name> and --dist <dir>. Run "llmify help".');
  const library = readLibrary({ packageName: options.package, packageFolder: options.dist, root: options.root, docsDirs: options.docs, include: options.include, exclude: options.exclude });
  const files = makeFiles(command, library, options);
  const outDir = resolve(options.out ?? DEFAULT_OUT[command]);
  writeFiles(outDir, files, command === 'skill' ? `skill ${library.name}` : command);
  const cost = command === 'llms' ? '' : `\n\n${formatCost(measureSkill(files))}`;
  return `${library.name} ${library.version}: ${countKinds(library)}\nWrote ${files.size} files to ${outDir}${cost}`;
}

function makeFiles(command: MakeCommand, library: Library, options: CliOptions): FileMap {
  const instructions = options.instructions ? readFileSync(options.instructions, 'utf8') : undefined;
  if (command === 'llms') return makeLlmsFiles(library, { baseUrl: options['base-url'], instructions });
  if (command === 'skill') return makeSkillFiles(library, { name: options.name, instructions });
  return makePluginFiles(library, { name: options.name, instructions, repo: options.repo, version: options['plugin-version'], agents: readAgents(options.agents), pluginPackage: options['plugin-package'] });
}

function countKinds(library: Library): string {
  const counts = new Map<string, number>();
  for (const { api } of library.items) counts.set(api.kind, (counts.get(api.kind) ?? 0) + 1);
  return [...counts].map(([kind, count]) => `${count} ${kind}${count === 1 ? '' : 's'}`).join(', ');
}
