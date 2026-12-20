/** The link sections of llms.txt: one per kind, a link per item. */
import { oneLine, shorten, summarize } from '../library/markdown.js';
import { listByKind, type Library, type LibraryItem } from '../library/read-library.js';

/** Returns one block per kind: a heading, an empty line and the links. */
export function writeLinkSections(library: Library, folder: string): string[] {
  return listByKind(library).map(({ title, items }) => `## ${title}\n\n${items.map((item) => writeLink(item, folder)).join('\n')}`);
}

function writeLink({ slug, api }: LibraryItem, folder: string): string {
  const name = api.kind === 'pipe' ? api.pipeName : api.selector;
  const notes = [name && `\`${shorten(oneLine(name), 80)}\``, api.deprecated !== undefined && 'deprecated', summarize(api.description)].filter(Boolean).join(', ');
  return `- [${api.name}](${folder}/${slug}.md): ${notes || `${api.kind} of ${api.importPath}`}`;
}
