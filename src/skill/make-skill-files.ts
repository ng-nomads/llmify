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
  const files: FileMap = new Map([[`${name}/SKILL.md`, writeSkill(library, name, options.instructions)]]);
  for (const item of library.items) files.set(`${name}/references/${item.slug}.md`, `${describeItem(library, item)}\n`);
  return files;
}

export function readSkillName(library: Library, name = toKebabCase(library.name)): string {
  if (name.length > MAX_NAME || !VALID_NAME.test(name)) {
    throw new Error(`"${name}" is not a valid skill name. Use 1 to ${MAX_NAME} lower case letters, digits and single hyphens (--name).`);
  }
  return name;
}

function writeSkill(library: Library, name: string, instructions?: string): string {
  const start = joinBlocks([
    writeFrontMatter(library, name),
    `# ${library.name}`,
    library.description,
    writeRules(library),
    instructions && `## Instructions of the library team\n\n${lowerHeadings(instructions, 3)}`,
  ]);
  return `${joinBlocks([start, writeSkillIndex(library, Math.max(MIN_INDEX, MAX_SKILL - start.length))])}\n`;
}

/** JSON strings are valid YAML, so no text of the library can break the front matter. */
function writeFrontMatter(library: Library, name: string): string {
  return [
    '---',
    `name: ${name}`,
    `description: ${JSON.stringify(writeDescription(library))}`,
    'metadata:',
    `  package: ${JSON.stringify(library.name)}`,
    `  version: ${JSON.stringify(library.version)}`,
    '---',
  ].join('\n');
}

/** The agent reads only this text to decide if it needs the skill: first the use, then the names. */
export function writeDescription(library: Library): string {
  const names = library.items.map(({ api }) => toShortName(api.name));
  const use = `Use when you write or change Angular code that uses ${library.name}, or when you need a UI part that it has. Gives the correct imports, selectors, inputs, outputs and examples.`;
  return shorten(oneLine(`${use} Has: ${[...new Set(names)].join(', ')}.`), MAX_DESCRIPTION);
}

function writeRules(library: Library): string {
  return `## How to use this skill

1. Find the item in the lists below. Each name is also the name of its file: \`references/<name>.md\`.
2. Read that file before you write code. Open only the files that you need, never all of them.
3. Use only the inputs, outputs and slots in that file. If the library does not have something, say so. Do not invent it.
4. Copy the import path from the file.

These files describe version ${library.version}. If \`node_modules/${library.name}/package.json\` has another version, check the types in that package too.`;
}
