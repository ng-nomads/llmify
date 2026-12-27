/** The commands `llms`, `skill` and `plugin`: read the library, make the files, write them. */
import { readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { readLibrary, type Library } from '../library/read-library.js';
import { makeLlmsFiles } from '../llms/make-llms-files.js';
import { writeFiles, type FileMap } from '../output/write-files.js';
import { makePluginFiles, readAgents } from '../plugin/make-plugin-files.js';
import { makePluginPackage } from '../plugin/make-plugin-package.js';
import { makeSkillFiles } from '../skill/make-skill-files.js';
import { formatCost, measureSkill } from '../skill/measure-skill.js';
import { makeWellKnownFiles, WELL_KNOWN_FOLDER } from '../well-known/make-well-known-files.js';
import type { CliOptions } from './read-cli-options.js';

export type MakeCommand = 'llms' | 'skill' | 'plugin';

const DEFAULT_OUT: Record<MakeCommand, string> = { llms: 'llms', skill: 'skills', plugin: 'plugin' };

export function runMake(command: MakeCommand, options: CliOptions): string {
  if (!options.package === !options.dist) throw new Error('Give one of --package <name> and --dist <dir>. Run "llmify help".');
  const library = readLibrary({ packageName: options.package, packageFolder: options.dist, root: options.root, docsDirs: options.docs, include: options.include, exclude: options.exclude });
  if (command === 'plugin' && options['plugin-package'] && options.out && basename(resolve(options.out)) !== 'plugin') throw new Error('With --plugin-package, --out must end with /plugin, for example --out dist/ui-ai/plugin.');
  const files = makeFiles(command, library, options);
  const outDir = resolve(options.out ?? DEFAULT_OUT[command]);
  writeFiles(outDir, files, command === 'skill' ? `skill ${library.name}` : command);
  const packageLine = command === 'plugin' ? writePluginPackage(library, options, outDir) : '';
  const wellKnownLine = command === 'llms' ? '' : writeWellKnown(files, options['well-known']);
  const cost = command === 'llms' ? '' : `\n\n${formatCost(measureSkill(files))}`;
  return `${library.name} ${library.version}: ${countKinds(library)}\nWrote ${files.size} files to ${outDir}${packageLine}${wellKnownLine}${cost}`;
}

function makeFiles(command: MakeCommand, library: Library, options: CliOptions): FileMap {
  const instructions = options.instructions ? readFileSync(options.instructions, 'utf8') : undefined;
  if (command === 'llms') return makeLlmsFiles(library, { baseUrl: options['base-url'], instructions });
  if (command === 'skill') return makeSkillFiles(library, { name: options.name, instructions, useWhen: options['use-when'] });
  return makePluginFiles(library, { name: options.name, instructions, useWhen: options['use-when'], repo: options.repo, version: options['plugin-version'], agents: readAgents(options.agents), pluginPackage: options['plugin-package'] });
}

/** With --plugin-package: the package.json of that package, in the folder above `plugin/`. */
function writePluginPackage(library: Library, options: CliOptions, outDir: string): string {
  const name = options['plugin-package'];
  if (!name) return '';
  const packageDir = dirname(outDir);
  writeFiles(packageDir, new Map([['package.json', makePluginPackage(library, { name, version: options['plugin-version'] })]]), 'plugin-package');
  return `\nWrote ${packageDir}/package.json for ${name}`;
}

/** With --well-known: the files that `npx skills add <domain>` reads. */
function writeWellKnown(skillFiles: FileMap, dir: string | undefined): string {
  if (!dir) return '';
  const outDir = resolve(join(dir, WELL_KNOWN_FOLDER));
  const files = makeWellKnownFiles(skillFiles);
  writeFiles(outDir, files, 'well-known');
  return `\nWrote ${[...files.keys()].join(' and ')} to ${outDir}`;
}

function countKinds(library: Library): string {
  const counts = new Map<string, number>();
  for (const { api } of library.items) counts.set(api.kind, (counts.get(api.kind) ?? 0) + 1);
  return [...counts].map(([kind, count]) => `${count} ${kind}${count === 1 ? '' : 's'}`).join(', ');
}
