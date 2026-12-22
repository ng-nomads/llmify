/** Tests for writing files and removing the old files of a run. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { writeFiles } from '../../src/output/write-files.js';
import { useTempFolder } from '../support/consumer-library.js';

describe('output', () => {
  const dir = useTempFolder();

  test('the next run removes the folders that become empty', () => {
    writeFiles(dir(), new Map([['.codex-plugin/plugin.json', '1'], ['a/b/c.md', '1'], ['a/keep.md', '1']]), 'plugin');
    writeFiles(dir(), new Map([['a/keep.md', '2']]), 'plugin');
    expect(existsSync(join(dir(), '.codex-plugin'))).toBe(false);
    expect(existsSync(join(dir(), 'a/b'))).toBe(false);
    expect(existsSync(join(dir(), 'a/keep.md'))).toBe(true);
  });

  test('the next run removes its old files only', () => {
    writeFiles(dir(), new Map([['a.md', '1'], ['b.md', '1']]), 'llms');
    writeFileSync(join(dir(), 'mine.md'), 'mine');
    writeFiles(dir(), new Map([['a.md', '2']]), 'llms');
    expect(readFileSync(join(dir(), 'a.md'), 'utf8')).toBe('2');
    expect(existsSync(join(dir(), 'b.md'))).toBe(false);
    expect(existsSync(join(dir(), 'mine.md'))).toBe(true);
  });

  test('a file that llmify did not make stays', () => {
    writeFileSync(join(dir(), 'llms.txt'), 'mine');
    expect(() => writeFiles(dir(), new Map([['llms.txt', 'new']]), 'llms')).toThrow(/did not make/);
    expect(readFileSync(join(dir(), 'llms.txt'), 'utf8')).toBe('mine');
  });

  test('a changed list cannot remove files outside the folder', () => {
    const out = join(dir(), 'out');
    writeFiles(out, new Map([['a.md', '1']]), 'llms');
    writeFileSync(join(dir(), 'outside.md'), 'x');
    writeFileSync(join(out, '.llmify.json'), JSON.stringify({ llms: ['../outside.md', 'a.md'] }));
    writeFiles(out, new Map([['a.md', '1']]), 'llms');
    expect(existsSync(join(dir(), 'outside.md'))).toBe(true);
  });
});
