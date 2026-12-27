/**
 * Golden test: without an ngcode manifest, the llms, skill and plugin files stay
 * byte-identical. Set UPDATE_GOLDEN=1 to write the file again (only for a change
 * that is on purpose).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { makeLlmsFiles } from '../../src/llms/make-llms-files.js';
import type { FileMap } from '../../src/output/write-files.js';
import { makePluginFiles } from '../../src/plugin/make-plugin-files.js';
import { makeSkillFiles } from '../../src/skill/make-skill-files.js';
import { library } from '../support/consumer-library.js';

const GOLDEN = fileURLToPath(new URL('./consumer-library.golden.txt', import.meta.url));

/** All files of one command as one text, in name order. */
function writeFileMap(command: string, files: FileMap): string {
  return [...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, text]) => `=== ${command}/${name}\n${text}`).join('\n');
}

describe('output without an ngcode manifest', () => {
  test('the llms, skill and plugin files are the same as before', () => {
    const text = [
      writeFileMap('llms', makeLlmsFiles(library, { baseUrl: 'https://acme.dev/ui' })),
      writeFileMap('skill', makeSkillFiles(library)),
      writeFileMap('plugin', makePluginFiles(library, { repo: 'acme/ui' })),
    ].join('\n');
    if (process.env['UPDATE_GOLDEN'] === '1') writeFileSync(GOLDEN, text);
    expect(text).toBe(readFileSync(GOLDEN, 'utf8'));
  });
});
