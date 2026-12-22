/** Tests for reading the library, file names and Markdown helpers. */
import { describe, expect, test } from 'vitest';
import { makeSlugs, toKebabCase } from '../../src/library/make-slugs.js';
import { codeBlock, summarize } from '../../src/library/markdown.js';
import { readLibrary, type Library } from '../../src/library/read-library.js';
import { library, root } from '../support/consumer-library.js';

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
