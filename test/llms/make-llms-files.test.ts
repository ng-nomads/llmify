/** Tests for the llms.txt files and the item pages. */
import { describe, expect, test } from 'vitest';
import { checkLlmsText } from '../../src/check/check-llms-text.js';
import { describeItem } from '../../src/library/describe-item.js';
import { findTypes, usePublicNames } from '../../src/library/find-types.js';
import type { Library } from '../../src/library/read-library.js';
import { lowerHeadings, makeLlmsFiles } from '../../src/llms/make-llms-files.js';
import { library } from '../support/consumer-library.js';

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
