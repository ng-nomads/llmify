import { countTokens, withoutCode } from '../library/markdown.js';

/** Checks the text of one llms.txt: the format of https://llmstxt.org (errors) and good practice (warnings). */
export interface Finding {
  level: 'error' | 'warning';
  message: string;
}

export interface LlmsLink {
  name: string;
  url: string;
  notes: string;
}

const LINK_LINE = /^[-*+] \[([^\]]+)\]\(([^)\s]+)\)(?::\s*(.*))?/;
const MAX_TOKENS = 8000;

const error = (message: string): Finding => ({ level: 'error', message });
const warning = (message: string): Finding => ({ level: 'warning', message });

/** The links of the sections (below the first H2). */
export function readLinks(source: string): LlmsLink[] {
  const text = withoutCode(source);
  const sections = text.slice(Math.max(0, text.search(/^## /m)));
  if (!/^## /m.test(text)) return [];
  return sections.split('\n').flatMap((line) => {
    const match = LINK_LINE.exec(line);
    return match ? [{ name: match[1] as string, url: match[2] as string, notes: match[3] ?? '' }] : [];
  });
}

export function checkLlmsText(source: string): Finding[] {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const plain = withoutCode(text);
  const links = readLinks(text);
  const findings: Finding[] = [];
  if (!/^# \S/.test(text)) findings.push(error('The file must start with "# " and the name of the library.'));
  if ((plain.match(/^# /gm) ?? []).length > 1) findings.push(error('The file must have only one H1.'));
  if (!/^> \S/m.test(text.split(/^## /m)[0] as string)) findings.push(warning('Add a summary line ("> ...") below the title.'));
  if (links.length === 0) findings.push(warning('Add at least one "## " section with links: "- [Name](url): notes".'));
  if (links.some((link) => !link.notes)) findings.push(warning(`Add notes to each link. Without notes: ${listNames(links.filter((link) => !link.notes))}.`));
  const duplicates = links.filter((link, index) => links.findIndex((other) => other.url === link.url) !== index);
  if (duplicates.length > 0) findings.push(warning(`Remove the links that are there two times: ${listNames(duplicates)}.`));
  const tokens = countTokens(text);
  if (tokens > MAX_TOKENS) findings.push(warning(`The file has about ${tokens} tokens. Keep it below ${MAX_TOKENS}.`));
  return findings;
}

function listNames(links: LlmsLink[]): string {
  const names = links.slice(0, 5).map((link) => link.name).join(', ');
  return links.length > 5 ? `${names} and ${links.length - 5} more` : names;
}
