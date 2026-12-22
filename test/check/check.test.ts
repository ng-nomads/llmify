/** Tests for the llms.txt checks of a folder and of a live site. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkLlmsFolder } from '../../src/check/check-llms-folder.js';
import { checkLlmsText } from '../../src/check/check-llms-text.js';
import { checkSite, listLlmsUrls, listMarkdownUrls } from '../../src/check/check-site.js';
import { useTempFolder } from '../support/consumer-library.js';

describe('check', () => {
  const dir = useTempFolder();

  test('finds a wrong format and a link without a file', () => {
    expect(checkLlmsText('Hello')[0]?.level).toBe('error');
    expect(checkLlmsText('# A\n\n> b\n\n## C\n\n- [x](x.md)\n- [y](x.md): y').map((finding) => finding.message).join()).toMatch(/Without notes: x.*two times: y/);
    writeFileSync(join(dir(), 'llms.txt'), '# A\n\n> b\n\n## C\n\n- [x](x.md): x');
    expect(checkLlmsFolder(dir())).toEqual([{ level: 'error', message: 'The link x.md has no file.' }]);
  });

  test('the places to look for a page', () => {
    expect(listLlmsUrls('https://a.dev/docs/ui/button.html')).toEqual(['https://a.dev/docs/ui/llms.txt', 'https://a.dev/docs/llms.txt', 'https://a.dev/llms.txt']);
    expect(listMarkdownUrls('https://a.dev/docs/')).toEqual(['https://a.dev/docs/index.md']);
    expect(listMarkdownUrls('https://a.dev/b.html')).toEqual(['https://a.dev/b.html.md', 'https://a.dev/b.md']);
  });

  const serve = (pages: Record<string, string>) => (async (url: string) => new Response(pages[url] ?? '<!doctype html>', { status: pages[url] ? 200 : 404 })) as unknown as typeof fetch;
  const llms = '# A\n\n> b\n\n## C\n\n- [x](x.md): x';

  test('a good site has no findings; a bare site has all of them', async () => {
    const html = `<link rel="alternate" type="text/markdown" href="b.md"><link href='/llms.txt' rel='describedby'>`;
    expect(await checkSite('https://a.dev/b.html', serve({ 'https://a.dev/b.html': html, 'https://a.dev/b.md': '# B', 'https://a.dev/llms.txt': llms }))).toEqual([]);
    expect(await checkSite('https://a.dev/b.html', serve({ 'https://a.dev/b.html': '<html>' }))).toHaveLength(4);
  });
});
