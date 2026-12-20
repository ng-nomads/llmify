/**
 * Checks a page of a live site for the v2 rules: an llms.txt for the page, a Markdown copy of the page,
 * and the two link tags (rel="alternate" and rel="describedby") that lead an agent to them.
 */
import { checkLlmsText, type Finding } from './check-llms-text.js';

const error = (message: string): Finding => ({ level: 'error', message });

interface PageLink {
  rel: string;
  type: string;
  href: string;
}

export async function checkSite(address: string, get: typeof fetch = fetch): Promise<Finding[]> {
  const page = await get(address);
  if (!page.ok) return [error(`${address} answers ${page.status}.`)];
  const pageUrl = page.url || address;
  const links = [...readHeaderLinks(page.headers.get('link') ?? ''), ...readHtmlLinks(await page.text())];
  const alternate = links.find((link) => hasRel(link, 'alternate') && link.type === 'text/markdown');
  const describedBy = links.find((link) => hasRel(link, 'describedby'));
  return [
    ...(await checkLlmsFile(pageUrl, describedBy, get)),
    ...(await checkMarkdownCopy(pageUrl, alternate, get)),
  ];
}

async function checkLlmsFile(pageUrl: string, tag: PageLink | undefined, get: typeof fetch): Promise<Finding[]> {
  const missingTag = tag ? [] : [error('The page has no <link rel="describedby" href="…/llms.txt">.')];
  const text = await findText(tag ? [new URL(tag.href, pageUrl).href] : listLlmsUrls(pageUrl), get);
  return [...missingTag, ...(text === undefined ? [error(`No llms.txt for ${pageUrl}.`)] : checkLlmsText(text))];
}

async function checkMarkdownCopy(pageUrl: string, tag: PageLink | undefined, get: typeof fetch): Promise<Finding[]> {
  const missingTag = tag ? [] : [error('The page has no <link rel="alternate" type="text/markdown" href="…">.')];
  const text = await findText(tag ? [new URL(tag.href, pageUrl).href] : listMarkdownUrls(pageUrl), get);
  return [...missingTag, ...(text === undefined ? [error(`No Markdown copy of ${pageUrl}.`)] : [])];
}

/** From the folder of the page up to the root: the nearest llms.txt wins. */
export function listLlmsUrls(pageUrl: string): string[] {
  const { origin, pathname } = new URL(pageUrl);
  const folders = pathname.split('/').slice(1, -1);
  return Array.from({ length: folders.length + 1 }, (_, up) => `${origin}/${[...folders.slice(0, folders.length - up), 'llms.txt'].join('/')}`);
}

export function listMarkdownUrls(pageUrl: string): string[] {
  const { origin, pathname } = new URL(pageUrl);
  if (pathname.endsWith('/')) return [`${origin}${pathname}index.md`];
  return [...new Set([`${origin}${pathname}.md`, `${origin}${pathname.replace(/\.[^./]+$/, '')}.md`])];
}

/** The first address that answers with text. Many sites answer HTML for a missing file. */
async function findText(urls: string[], get: typeof fetch): Promise<string | undefined> {
  for (const url of urls) {
    const response = await get(url);
    const text = response.ok ? await response.text() : '';
    if (text.trim() && !/^\s*<(!doctype|html)/i.test(text)) return text;
  }
  return undefined;
}

const hasRel = (link: PageLink, rel: string): boolean => link.rel.toLowerCase().split(/\s+/).includes(rel);

function readHtmlLinks(html: string): PageLink[] {
  return [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => {
    const read = (name: string): string => {
      const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
      return match?.[1] ?? match?.[2] ?? match?.[3] ?? '';
    };
    return { rel: read('rel'), type: read('type'), href: read('href') };
  });
}

function readHeaderLinks(header: string): PageLink[] {
  return [...header.matchAll(/<([^>]*)>([^<]*)/g)].map(([, href, rest]) => {
    const read = (name: string): string => new RegExp(`;\\s*${name}="?([^";,]*)`, 'i').exec(rest ?? '')?.[1] ?? '';
    return { rel: read('rel'), type: read('type'), href: href ?? '' };
  });
}
