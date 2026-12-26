/**
 * One agent skill per library (https://agentskills.io/specification):
 *   <skill>/SKILL.md                 when to use it, the rules, the list of items
 *   <skill>/references/<name>.md     the API of one item; the agent opens it only when it needs it
 * One skill per library, not per item: an agent keeps the description of every skill in its context.
 * Only `name`, `description` and `metadata` are in the front matter: every harness accepts them.
 */
import type { FileMap } from '../output/write-files.js';
import { describeItem } from '../library/describe-item.js';
import { joinBlocks, oneLine, shorten } from '../library/markdown.js';
import { toKebabCase, toShortName } from '../library/make-slugs.js';
import type { Library } from '../library/read-library.js';
import { lowerHeadings } from '../llms/make-llms-files.js';
import { writeSkillIndex } from './write-skill-index.js';

export interface SkillOptions {
  /** The skill name (default: the package name in kebab case, `@acme/ui` -> `acme-ui`). */
  name?: string;
  /** Text of the library team. It goes into SKILL.md. */
  instructions?: string;
  /** More words for the description, so that the agent picks the skill: other names of the library, old names. */
  useWhen?: string;
}

const MAX_NAME = 64;
/** The standard allows 1024 characters. This text is in every session, so it is shorter. */
const MAX_DESCRIPTION = 600;
/** The standard recommends less than 5000 tokens for SKILL.md. */
const MAX_SKILL = 4500 * 4;
const MIN_INDEX = 2000;
const VALID_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function makeSkillFiles(library: Library, options: SkillOptions = {}): FileMap {
  const name = readSkillName(library, options.name);
  const files: FileMap = new Map([[`${name}/SKILL.md`, writeSkill(library, name, options)]]);
  for (const item of library.items) files.set(`${name}/references/${item.slug}.md`, `${describeItem(library, item)}\n`);
  return files;
}

export function readSkillName(library: Library, name = toKebabCase(library.name)): string {
  if (name.length > MAX_NAME || !VALID_NAME.test(name)) {
    throw new Error(`"${name}" is not a valid skill name. Use 1 to ${MAX_NAME} lower case letters, digits and single hyphens (--name).`);
  }
  return name;
}

function writeSkill(library: Library, name: string, { instructions, useWhen }: SkillOptions): string {
  const start = joinBlocks([
    writeFrontMatter(library, name, useWhen),
    `# ${library.name}`,
    library.description,
    writeRules(library),
    instructions && `## Instructions of the library team\n\n${lowerHeadings(instructions, 3)}`,
  ]);
  return `${joinBlocks([start, writeSkillIndex(library, Math.max(MIN_INDEX, MAX_SKILL - start.length))])}\n`;
}

/** JSON strings are valid YAML, so no text of the library can break the front matter. */
function writeFrontMatter(library: Library, name: string, useWhen?: string): string {
  return [
    '---',
    `name: ${name}`,
    `description: ${JSON.stringify(writeDescription(library, useWhen))}`,
    'metadata:',
    `  package: ${JSON.stringify(library.name)}`,
    `  version: ${JSON.stringify(library.version)}`,
    '---',
  ].join('\n');
}

/**
 * The agent reads only this text to decide if it needs the skill. Users name items by selector
 * (`acme-button`), not by class, and ask to migrate or fix, not only to write. So the text has
 * the tasks, the selector prefixes, the words of the library team, then the names.
 */
export function writeDescription(library: Library, useWhen?: string): string {
  const prefixes = readSelectorPrefixes(library);
  const selectors = prefixes.length ? ` (selectors ${prefixes.map((prefix) => `${prefix}-*`).join(', ')})` : '';
  const use = `Use for any task with ${library.name}${selectors}: write, change, fix, review or migrate code that uses it, replace deprecated or legacy parts, or answer questions about its API. Use it also when the user names one of its items without the package name.`;
  const gives = 'Gives the correct imports, selectors, inputs, outputs and examples.';
  const names = [...new Set(library.items.map(({ api }) => readItemName(api.selector, api.name)))];
  return shorten(oneLine([use, useWhen, gives, `Has: ${names.join(', ')}.`].filter(Boolean).join(' ')), MAX_DESCRIPTION);
}

const ELEMENT_SELECTOR = /^([a-z][a-z0-9]*)-[a-z0-9-]+$/;

/** The element selector when the item has one, else the class name. */
const readItemName = (selector: string | undefined, className: string): string => (selector && ELEMENT_SELECTOR.test(selector) ? selector : toShortName(className));

/** `acme` when two or more element selectors start with `acme-`. */
export function readSelectorPrefixes(library: Library): string[] {
  const counts = new Map<string, number>();
  for (const { api } of library.items) {
    const match = ELEMENT_SELECTOR.exec(api.selector ?? '');
    if (match) counts.set(match[1]!, (counts.get(match[1]!) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count >= 2).map(([prefix]) => prefix);
}

function writeRules(library: Library): string {
  return `## How to use this skill

1. Find the item in the lists below. Each name is also the name of its file: \`references/<name>.md\`.
2. Read that file before you write code. Open only the files that you need, never all of them.
3. Use only the inputs, outputs and slots in that file. If the library does not have something, say so. Do not invent it.
4. Copy the import path from the file.

These files describe version ${library.version}. If \`node_modules/${library.name}/package.json\` has another version, check the types in that package too.`;
}
