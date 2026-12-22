/** Tests for the include and exclude patterns. */
import { describe, expect, test } from 'vitest';
import { makeLlmsFiles } from '../../src/llms/make-llms-files.js';
import { readLibrary } from '../../src/library/read-library.js';
import { makePluginFiles } from '../../src/plugin/make-plugin-files.js';
import { root } from '../support/consumer-library.js';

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
