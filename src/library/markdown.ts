/** Small Markdown helpers. */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** A code block. The fence is longer than any fence in the code. */
export function codeBlock(language: string, code: string): string {
  const longest = Math.max(2, ...(code.match(/`{3,}/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${code.trimEnd()}\n${fence}`;
}

export const joinBlocks = (blocks: Array<string | false | undefined>): string => blocks.filter(Boolean).join('\n\n');

export const listSection = (heading: string, lines: string[]): string => (lines.length > 0 ? `${heading}\n\n${lines.join('\n')}` : '');

/** About 4 characters are one token. Good enough for a budget. */
export const countTokens = (text: string): number => Math.ceil(text.length / 4);

/** The first sentence, not longer than `limit`. */
export function summarize(text: string | undefined, limit = 140): string {
  const sentence = oneLine(text ?? '').split(/(?<=[.!?])\s/)[0] ?? '';
  return shorten(sentence, limit);
}

/** Cuts at a word. */
export function shorten(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The text without its code blocks, for a search for headings and links. */
export const withoutCode = (text: string): string => text.replace(/^[ \t]*(```+|~~~+)[\s\S]*?^[ \t]*\1/gm, '');
