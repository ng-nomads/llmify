import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { checkLlmsFolder } from '../src/check/check-llms-folder.js';
import { checkLlmsText } from '../src/check/check-llms-text.js';
import { checkSite, listLlmsUrls, listMarkdownUrls } from '../src/check/check-site.js';
import { describeItem } from '../src/library/describe-item.js';
import { findTypes, usePublicNames } from '../src/library/find-types.js';
import { codeBlock, summarize } from '../src/library/markdown.js';
import { makeSlugs, toKebabCase } from '../src/library/make-slugs.js';
import { readLibrary, type Library } from '../src/library/read-library.js';
import { lowerHeadings, makeLlmsFiles } from '../src/llms/make-llms-files.js';
import { writeFiles } from '../src/output/write-files.js';
import { makePluginFiles, readAgents } from '../src/plugin/make-plugin-files.js';
import { makePluginPackage, readPeerRange } from '../src/plugin/make-plugin-package.js';
import { makeSkillFiles, writeDescription } from '../src/skill/make-skill-files.js';
import { measureSkill } from '../src/skill/measure-skill.js';

const root = fileURLToPath(new URL('./fixtures/consumer-app', import.meta.url));
const library = readLibrary({ packageName: '@acme/ui', root });

let folder = '';
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'llmify-')); });
afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe('library', () => {
  test('keeps the exported items and leaves out test entry points and abstract classes', () => {
    const names = library.items.map(({ api }) => api.name);
    expect(names).toContain('ButtonComponent');
    expect(names).not.toContain('AcmeTestHostDirective');
    expect(names).not.toContain('FieldBaseComponent');
  });

  test('a package without Angular items gives a clear error', () => {
    expect(() => readLibrary({ packageName: '@acme/none', root })).toThrow(/@acme\/none/);
  });

  test('file names are short, safe and unique', () => {
    const items = [['ButtonComponent', 'x-button', ''], ['NewButtonComponent', 'x-button', ''], ['TooltipDirective', '[xTooltip]', ''], ['TooltipComponent', undefined, ''], ['Pipe', undefined, ''], ['CardComponent', undefined, '/a'], ['CardComponent', undefined, '/b'], ['DateComponent', 'x-date', '/forms/DatePicker']]
      .map(([name, selector, path]) => ({ name, selector, importPath: `@acme/ui${path}` }) as Library['items'][number]['api']);
    expect(makeSlugs(items, '@acme/ui')).toEqual(['x-button', 'x-button--new-button', 'tooltip', 'tooltip--tooltip-component', 'pipe', 'a/card', 'b/card', 'forms/date-picker/x-date']);
    expect(toKebabCase('@acme/ui')).toBe('acme-ui');
    expect(toKebabCase('HTMLViewer')).toBe('html-viewer');
  });

  test('a code block is safe when the code has a fence', () => {
    expect(codeBlock('md', '```ts\n```')).toBe('````md\n```ts\n```\n````');
    expect(summarize('First one. Second one.')).toBe('First one.');
  });
});

describe('include and exclude', () => {
  const namesOf = (filter: { include?: string[]; exclude?: string[] }) => readLibrary({ packageName: '@acme/ui', root, ...filter }).items.map(({ api }) => api.name);

  test.each([['ButtonComponent'], ['acme-button'], ['buttoncomp*'], ['acme-but*']])('%s leaves out the button', (pattern) => {
    expect(namesOf({ exclude: [pattern] })).toEqual(namesOf({}).filter((name) => name !== 'ButtonComponent'));
  });

  test('patterns can be a selector in brackets, a kind or a list', () => {
    expect(namesOf({ exclude: ['[acmeTooltip]'] })).not.toContain('TooltipDirective');
    expect(namesOf({ exclude: ['kind:component, kind:service'] })).toEqual(['TooltipDirective', 'TruncatePipe']);
    expect(namesOf({ include: ['kind:component'], exclude: ['*Dialog*', 'HostLogicComponent'] })).toEqual(['ButtonComponent', 'CardComponent', 'TextFieldComponent']);
  });

  test('an item that is left out is in no file', () => {
    const small = readLibrary({ packageName: '@acme/ui', root, exclude: ['ButtonComponent'] });
    const texts = [...makeLlmsFiles(small), ...makePluginFiles(small)];
    expect(texts.filter(([file, text]) => file.includes('acme-button') || text.includes('ButtonComponent'))).toEqual([]);
  });

  test('a pattern without a match and an empty result are errors', () => {
    expect(() => namesOf({ exclude: ['Buton'] })).toThrow('--exclude matches no item: Buton');
    expect(() => namesOf({ exclude: ['*'] })).toThrow(/leave no items/);
  });
});

describe('llms', () => {
  const files = makeLlmsFiles(library, { baseUrl: 'https://acme.dev/ui', instructions: '# Forms\n\nUse `formControl`.\n\n```sh\n# a comment\n```' });

  test('one page per item, an index and a full text', () => {
    expect([...files.keys()].filter((file) => file.startsWith('components/'))).toHaveLength(library.items.length);
    const page = files.get('components/acme-button.md') as string;
    expect(page).toContain("import { ButtonComponent } from '@acme/ui';");
    expect(page).toContain('- `aria-label: string` (required)');
    expect(page).toContain("type AcmeButtonVariant = 'filled' | 'outlined' | 'text';");
    expect(page).not.toContain('pressedChange');
    expect(files.get('llms-full.txt')).toContain('\n## ButtonComponent\n');
  });

  test('a page has the inputs of the base class', () => {
    const field = library.items.find(({ api }) => api.name === 'TextFieldComponent')!;
    expect(describeItem(library, field)).toContain('- `label: ');
    expect(describeItem(library, field)).not.toContain('- Extends:');
    expect(describeItem(library, { slug: 'x', api: { ...field.api, extends: 'MatTooltip' } })).toContain('- Extends: `MatTooltip`');
  });

  test('a type that the bundler renamed has its public name and its own values', () => {
    const types = [{ name: 'Size', signature: "type Size$1 = 'small' | 'large'" }, { name: 'Tone', signature: "type Tone = 'red'" }].map((type) => ({ ...type, kind: 'type' }));
    const model = { ...library.model, items: types } as unknown as Library['model'];
    expect(findTypes(model, ['Size$1'])).toEqual(["type Size$1 = 'small' | 'large'"]);
    expect(findTypes(model, ['Size'])).toEqual([]);
    const twoPaths = { ...model, items: ['a', 'b'].map((path) => ({ name: 'Size', kind: 'type', importPath: path, signature: `type Size = '${path}'` })) } as unknown as Library['model'];
    expect(findTypes(twoPaths, ['Size'], 'a')).toEqual(["type Size = 'a'"]);
    expect(usePublicNames(model, 'size: Size$1, other: Other$1')).toBe('size: Size, other: Other$1');
  });

  test('two items with the same selector name each other', () => {
    const button = library.items[0]!;
    const twin = { slug: 'twin', api: { ...button.api, name: 'NewButtonComponent' } };
    const page = describeItem({ ...library, items: [...library.items, twin] }, twin);
    expect(page).toContain('- Same selector as: `ButtonComponent` from `@acme/ui`. Import only one of them.');
  });

  test('methods: a component shows the documented ones, a service shows all, and hooks of Angular never show', () => {
    const methods = [['focus', 'Moves the focus.'], ['onInnerClick', ''], ['writeValue', 'Sets the value.'], ['ngOnInit', 'Starts.']]
      .map(([name, description]) => ({ name: name as string, signature: `${name}(): void`, description }));
    const describeKind = (kind: 'component' | 'service') => describeItem(library, { slug: 'x', api: { ...library.items[0]!.api, kind, methods } });
    expect(describeKind('component').match(/^- `\w+\(\): void`/gm)).toEqual(['- `focus(): void`']);
    expect(describeKind('service').match(/^- `\w+\(\): void`/gm)).toEqual(['- `focus(): void`', '- `onInnerClick(): void`']);
  });

  test('the index follows the format and has the instructions below the summary', () => {
    const index = files.get('llms.txt') as string;
    expect(checkLlmsText(index)).toEqual([]);
    expect(index).toContain('\nBase URL: https://acme.dev/ui/\n');
    expect(index).toContain('\n### Forms\n');
    expect(index).toContain('\n# a comment\n');
  });

  test('headings move down but keep their order', () => {
    expect(lowerHeadings('## A\n### B', 3)).toBe('### A\n#### B');
  });
});

describe('skill and plugin', () => {
  test('the skill has valid front matter and a reference per item', () => {
    const files = makeSkillFiles(library);
    const skill = files.get('acme-ui/SKILL.md') as string;
    expect(skill).toMatch(/^---\nname: acme-ui\ndescription: "Use when [^\n]*"\nmetadata:\n/);
    expect(files.size).toBe(library.items.length + 1);
    const names = [...skill.matchAll(/^- ([a-z0-9/-]+)(:|$)/gm)].map((match) => match[1]);
    expect(names).toEqual(library.items.map((item) => item.slug));
    expect(names).toContain('tooltip/tooltip');
  });

  test('text of the library cannot break the front matter, and the description has a limit', () => {
    const hostile = { ...library, name: 'a"\n---\nb', items: Array.from({ length: 400 }, (_, index) => ({ slug: `s${index}`, api: { ...library.items[0]!.api, name: `Long${index}Component` } })) };
    const description = writeDescription(hostile);
    expect(description.length).toBeLessThanOrEqual(600);
    expect(description).not.toContain('\n');
  });

  test.each([150, 600])('SKILL.md of a library with %i items stays in the budget and names each item', (count) => {
    const api = { ...library.items[0]!.api, description: 'A long description of what this component does, with many words that use context for nothing.' };
    const large = { ...library, items: Array.from({ length: count }, (_, index) => ({ slug: `acme-part-${index}`, api: { ...api, name: `Part${index}Component` } })) };
    const files = makeSkillFiles(large, { instructions: 'Use the theme.' });
    expect(measureSkill(files).onUse).toBeLessThan(5000);
    expect(files.get('acme-ui/SKILL.md')).toContain(`acme-part-${count - 1}`);
  });

  test('the cost has the three steps', () => {
    const cost = measureSkill(makePluginFiles(library));
    expect(cost.always).toBeLessThan(160);
    expect(cost.always).toBeLessThan(cost.onUse);
    expect(cost.averageItem).toBeLessThanOrEqual(cost.largestItem);
    expect(cost.everything).toBeGreaterThan(cost.onUse);
  });

  test.each(['Acme', 'a--b', '-a', 'a'.repeat(65)])('the name %s is refused', (name) => {
    expect(() => makeSkillFiles(library, { name })).toThrow(/not a valid skill name/);
  });

  test('the plugin has manifests for Claude Code, Codex and Vibe', () => {
    const files = makePluginFiles(library, { repo: 'acme/ui-plugin', version: '9.0.0' });
    const read = (file: string) => JSON.parse(files.get(file) as string);
    expect(read('.claude-plugin/plugin.json')).toMatchObject({ name: 'acme-ui', version: '9.0.0' });
    expect(read('.codex-plugin/plugin.json')).toMatchObject({ name: 'acme-ui', skills: './skills/' });
    expect(read('plugin.json')).toMatchObject({ $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name: 'acme-ui', version: '9.0.0' });
    expect(files.get('README.md')).toContain('git clone https://github.com/acme/ui-plugin .vibe/plugins/acme-ui');
    expect(read('.claude-plugin/marketplace.json').plugins[0]).toMatchObject({ name: 'acme-ui', source: './' });
    expect(read('.agents/plugins/marketplace.json').plugins[0].policy.installation).toBe('AVAILABLE');
    expect(files.has('skills/acme-ui/SKILL.md')).toBe(true);
    expect(files.get('README.md')).toContain('claude plugin marketplace add acme/ui-plugin');
    expect(makePluginFiles(library).get('README.md')).toContain('claude plugin marketplace add ./node_modules/@acme/ui/plugin');
    expect(makePluginFiles(library).get('README.md')).toContain('cp -R ./node_modules/@acme/ui/plugin .vibe/plugins/acme-ui');
    expect(() => makePluginFiles(library, { name: 'claude-acme' })).toThrow(/reserved/);
  });

  test('only the chosen agents get a manifest', () => {
    const files = makePluginFiles(library, { agents: ['claude', 'vibe'] });
    expect([...files.keys()].filter((file) => !file.startsWith('skills/')).sort()).toEqual(['.claude-plugin/marketplace.json', '.claude-plugin/plugin.json', 'README.md', 'plugin.json']);
    expect(files.get('README.md')).toContain('## Mistral Vibe');
    expect(files.get('README.md')).not.toContain('## Codex');
    expect([...makePluginFiles(library, { agents: ['codex'] }).keys()]).toEqual(expect.arrayContaining(['plugin.json', '.codex-plugin/plugin.json', '.agents/plugins/marketplace.json']));
    expect([...makePluginFiles(library, { agents: ['codex'] }).keys()]).not.toContain('.claude-plugin/plugin.json');
    expect(readAgents(['codex, Vibe'])).toEqual(['codex', 'vibe']);
    expect(() => readAgents(['cursor'])).toThrow('Unknown agent "cursor"');
  });

  test('the README names the plugin package when it is not the library', () => {
    const readme = makePluginFiles(library, { pluginPackage: '@acme/ui-ai' }).get('README.md') as string;
    expect(readme).toContain('npm install --save-dev @acme/ui-ai');
    expect(readme).toContain('claude plugin marketplace add ./node_modules/@acme/ui-ai/plugin');
    expect(readme).toContain('cp -R ./node_modules/@acme/ui-ai/plugin .vibe/plugins/acme-ui');
  });

  test('the README tells how to update the plugin after an update of the library', () => {
    const readme = makePluginFiles(library).get('README.md') as string;
    expect(readme).toContain('claude plugin update acme-ui@acme-ui');
  });

  test('the plugin package has a peer dependency on its version of the library', () => {
    const manifest = JSON.parse(makePluginPackage(library, { name: '@acme/ui-ai' })) as { version: string; files: string[]; peerDependencies: Record<string, string> };
    expect(manifest.version).toBe(library.version);
    expect(manifest.files).toEqual(['plugin']);
    expect(manifest.peerDependencies).toEqual({ [library.name]: readPeerRange(library.version) });
    expect(readPeerRange('1.2.3')).toBe('1.2.x');
    expect(readPeerRange('21.0.0-next.4')).toBe('21.0.x');
  });
});

describe('output', () => {
  test('the next run removes the folders that become empty', () => {
    writeFiles(folder, new Map([['.codex-plugin/plugin.json', '1'], ['a/b/c.md', '1'], ['a/keep.md', '1']]), 'plugin');
    writeFiles(folder, new Map([['a/keep.md', '2']]), 'plugin');
    expect(existsSync(join(folder, '.codex-plugin'))).toBe(false);
    expect(existsSync(join(folder, 'a/b'))).toBe(false);
    expect(existsSync(join(folder, 'a/keep.md'))).toBe(true);
  });

  test('the next run removes its old files only', () => {
    writeFiles(folder, new Map([['a.md', '1'], ['b.md', '1']]), 'llms');
    writeFileSync(join(folder, 'mine.md'), 'mine');
    writeFiles(folder, new Map([['a.md', '2']]), 'llms');
    expect(readFileSync(join(folder, 'a.md'), 'utf8')).toBe('2');
    expect(existsSync(join(folder, 'b.md'))).toBe(false);
    expect(existsSync(join(folder, 'mine.md'))).toBe(true);
  });

  test('a file that llmify did not make stays', () => {
    writeFileSync(join(folder, 'llms.txt'), 'mine');
    expect(() => writeFiles(folder, new Map([['llms.txt', 'new']]), 'llms')).toThrow(/did not make/);
    expect(readFileSync(join(folder, 'llms.txt'), 'utf8')).toBe('mine');
  });

  test('a changed list cannot remove files outside the folder', () => {
    const out = join(folder, 'out');
    writeFiles(out, new Map([['a.md', '1']]), 'llms');
    writeFileSync(join(folder, 'outside.md'), 'x');
    writeFileSync(join(out, '.llmify.json'), JSON.stringify({ llms: ['../outside.md', 'a.md'] }));
    writeFiles(out, new Map([['a.md', '1']]), 'llms');
    expect(existsSync(join(folder, 'outside.md'))).toBe(true);
  });
});

describe('check', () => {
  test('finds a wrong format and a link without a file', () => {
    expect(checkLlmsText('Hello')[0]?.level).toBe('error');
    expect(checkLlmsText('# A\n\n> b\n\n## C\n\n- [x](x.md)\n- [y](x.md): y').map((finding) => finding.message).join()).toMatch(/Without notes: x.*two times: y/);
    writeFileSync(join(folder, 'llms.txt'), '# A\n\n> b\n\n## C\n\n- [x](x.md): x');
    expect(checkLlmsFolder(folder)).toEqual([{ level: 'error', message: 'The link x.md has no file.' }]);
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
