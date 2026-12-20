/**
 * The llms.txt files (https://llmstxt.org, v2.1):
 *   llms.txt              the index, a link per item
 *   llms-full.txt         every page in one file
 *   components/<name>.md  the page of one item
 */
import type { FileMap } from '../output/write-files.js';
import { describeItem } from '../library/describe-item.js';
import { joinBlocks, oneLine, withoutCode } from '../library/markdown.js';
import type { Library } from '../library/read-library.js';
import { writeLinkSections } from './write-links.js';

export interface LlmsOptions {
  /** The address that the files are served from. Without it the links are relative. */
  baseUrl?: string;
  /** Text of the library team, for example rules for themes or forms. */
  instructions?: string;
}

export const PAGES_FOLDER = 'components';

export function makeLlmsFiles(library: Library, options: LlmsOptions = {}): FileMap {
  const files: FileMap = new Map();
  files.set('llms.txt', writeLlmsIndex(library, options));
  files.set('llms-full.txt', writeFullText(library, options));
  for (const item of library.items) files.set(`${PAGES_FOLDER}/${item.slug}.md`, `${describeItem(library, item)}\n`);
  return files;
}

function writeLlmsIndex(library: Library, { baseUrl, instructions }: LlmsOptions): string {
  return `${joinBlocks([
    `# ${library.name}`,
    `> ${writeSummary(library)}`,
    baseUrl && `Base URL: ${baseUrl.replace(/\/*$/, '/')}`,
    instructions && lowerHeadings(instructions, 3),
    ...writeLinkSections(library, PAGES_FOLDER),
    '## Full text\n\n- [llms-full.txt](llms-full.txt): Every page above in one file',
  ])}\n`;
}

function writeFullText(library: Library, { instructions }: LlmsOptions): string {
  const pages = library.items.map((item) => describeItem(library, item, 2));
  return `${joinBlocks([`# ${library.name} ${library.version}`, `> ${writeSummary(library)}`, instructions && lowerHeadings(instructions, 3), ...pages])}\n`;
}

const writeSummary = (library: Library): string => oneLine(`${library.description || 'Angular library'}${/[.!?]$/.test(library.description) ? '' : '.'} API of ${library.name} ${library.version}.`);

/** Moves the headings of a text down, so that its first level is `level`. H1 and H2 are reserved in llms.txt. */
export function lowerHeadings(text: string, level: number): string {
  const levels = [...withoutCode(text).matchAll(/^(#{1,6}) /gm)].map((match) => (match[1] as string).length);
  const shift = levels.length > 0 ? Math.max(0, level - Math.min(...levels)) : 0;
  let isCode = false;
  return text.trim().split('\n').map((line) => {
    if (/^\s*(```|~~~)/.test(line)) isCode = !isCode;
    return isCode ? line : line.replace(/^(#{1,6}) /, (_, marks: string) => `${'#'.repeat(Math.min(6, marks.length + shift))} `);
  }).join('\n');
}
