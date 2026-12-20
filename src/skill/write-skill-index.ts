/**
 * The list of items in SKILL.md. The agent loads all of it each time it uses the skill, so it has a
 * budget: the list uses the most detail that fits. The details of an item are only in its reference file.
 */
import { joinBlocks, summarize } from '../library/markdown.js';
import { listByKind, type Library, type LibraryItem } from '../library/read-library.js';

type WriteList = (items: LibraryItem[]) => string;

const withSummary = (limit: number): WriteList => (items) =>
  items.map(({ slug, api }) => {
    const notes = [api.deprecated !== undefined && 'deprecated', summarize(api.description, limit)].filter(Boolean).join(', ');
    return `- ${slug}${notes ? `: ${notes}` : ''}`;
  }).join('\n');

/** From the most detail to the least. */
const DETAIL_LEVELS: WriteList[] = [withSummary(120), withSummary(70), withSummary(40), (items) => items.map(({ slug }) => slug).join(', ')];

/** Returns the first list that has at most `maxLength` characters, else the shortest list. */
export function writeSkillIndex(library: Library, maxLength: number): string {
  let text = '';
  for (const writeList of DETAIL_LEVELS) {
    text = joinBlocks(listByKind(library).map(({ title, items }) => `## ${title}\n\n${writeList(items)}`));
    if (text.length <= maxLength) break;
  }
  return text;
}
