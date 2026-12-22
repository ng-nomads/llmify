/** The `@acme/ui` fixture library and a temp folder helper for the tests. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach } from 'vitest';
import { readLibrary } from '../../src/library/read-library.js';

export const root = fileURLToPath(new URL('../fixtures/consumer-app', import.meta.url));
export const library = readLibrary({ packageName: '@acme/ui', root });

/** Gives each test a new empty folder. Call `folder()` inside the test. */
export function useTempFolder(): () => string {
  let path = '';
  beforeEach(() => { path = mkdtempSync(join(tmpdir(), 'llmify-')); });
  afterEach(() => rmSync(path, { recursive: true, force: true }));
  return () => path;
}
