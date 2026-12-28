/**
 * Tests for the "Quick start" page (landing/start). The data files drive the page, so the test reads
 * them too: it checks them against their schemas, walks every path through the questions, and runs each
 * llmify command of each result against the fixture library with the built CLI.
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, test } from 'vitest';
import { allCases, DATA, loadEngine, readData, START } from './support/flow-cases.js';
import { buildCli, runAll, runnableLines } from './support/run-commands.js';
import { schemaErrors } from './support/schema-check.js';

const FILES = ['agents.json', 'questions.json', 'paths.json'];
const PLACEHOLDER = /\{([A-Za-z][\w.]*)(?:\|(\w+))?\}/g;
const engine = await loadEngine();
const { DERIVED } = await import(pathToFileURL(join(START, 'engine/derived.js')).href);
const data = await engine.loadFlowData(readData);
const cases = allCases(engine, data);
const llmify: string = data.paths.vars.llmify;

/** All texts in a JSON value. */
const textsOf = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textsOf) : [];

/** All insert objects of paths.json. */
const inserts = (): any[] =>
  Object.values<any>(data.paths.paths).flatMap((path) => path.groups.flatMap((group: any) => group.blocks)).filter((block) => block.insert);

/** The names that a template can use. */
function knownNames(): Set<string> {
  const steps = data.questions.steps;
  return new Set([
    ...steps.filter((step: any) => step.kind !== 'fields').map((step: any) => step.id),
    ...steps.flatMap((step: any) => (step.fields ?? []).map((field: any) => field.key)),
    ...Object.keys(DERIVED), ...Object.keys(data.paths.vars ?? {}),
    ...inserts().flatMap((insert) => Object.keys(insert)), 'source', 'sourceKind', 'skillsFolder',
  ]);
}

describe('flow page data', () => {
  test.each(FILES)('%s matches its schema', (file) => {
    const schema = file.replace('.json', '.schema.json');
    expect(readData(file).$schema).toBe(`./${schema}`);
    expect(schemaErrors(DATA, schema, readData(file))).toEqual([]);
  });

  test('each template uses only known names, and each agent note slot is used', () => {
    const known = knownNames();
    const texts = FILES.flatMap((file) => textsOf(readData(file)));
    const used = texts.flatMap((text) => [...text.matchAll(PLACEHOLDER)]);
    expect(used.map((match) => match[1]).filter((name) => !known.has(name) && !/^notes\.\w+$/.test(name))).toEqual([]);
    expect(used.map((match) => match[2]).filter((filter) => filter && filter !== 'quote')).toEqual([]);
    const slots = data.agents.flatMap((agent: any) => Object.keys(agent.notes ?? {}));
    expect(slots.filter((slot: string) => !texts.some((text) => text.includes(`{notes.${slot}}`)))).toEqual([]);
  });

  test('each insert, word set and source kind exists', () => {
    for (const insert of inserts()) {
      if (insert.insert !== 'agentInstall') expect(Object.keys(data.paths.blocks)).toContain(insert.insert);
      else for (const agent of data.agents) expect(Object.keys(agent.install)).toContain(insert.sourceKind);
    }
    for (const [, name] of JSON.stringify(data.paths).matchAll(/"use":\s*"(\w+)"/g)) expect(Object.keys(data.paths.wordSets)).toContain(name);
    expect(new Set(data.agents.map((agent: any) => agent.id)).size).toBe(data.agents.length);
  });

  test('every path of paths.json is reached by some answers', () => {
    const reached = new Set(cases.map((item) => engine.findPath(data, item.answers)?.[0]));
    expect(Object.keys(data.paths.paths).filter((id) => !reached.has(id))).toEqual([]);
  });
});

describe('flow page paths', () => {
  test.each(cases.map((item) => [`${item.shown.join(' > ')} ${JSON.stringify(item.answers)}`, item]))('%s', (_, item: any) => {
    const { answers, shown } = item;
    for (const step of data.questions.steps.filter((s: any) => shown.includes(s.id))) {
      expect(engine.stepText(data, answers, step.question, step.id)).toBeTruthy();
      expect(engine.stepText(data, answers, step.summary, step.id)).toBeTruthy();
      for (const field of step.fields ?? []) expect(engine.checkField(data, field, answers[field.key], answers)).toBe(true);
    }
    const groups = engine.resultGroups(data, answers);
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      expect(group.heading).toBeTruthy();
      for (const block of group.blocks) expect(block.title && (block.code || block.note)).toBeTruthy();
    }
  });
});

describe('flow page commands', () => {
  beforeAll(buildCli, 120_000);

  test('every llmify command of every path runs with the built CLI', async () => {
    const sequences = cases.map((item) => runnableLines(engine.resultGroups(data, item.answers), llmify));
    const { failures, ran } = await runAll(sequences, llmify);
    expect(failures).toEqual([]);
    expect(ran).toBeGreaterThan(0);
  }, 300_000);

  test('the Vibe copy commands, run two times, give one plugin folder', () => {
    if (!data.agents.some((agent: any) => agent.id === 'vibe')) return;
    const code = engine.installBlocks(data, ['vibe'], './node_modules/@acme/ui/plugin', 'acme-ui', 'node_modules')[0].code;
    const dir = mkdtempSync(join(tmpdir(), 'llmify-vibe-'));
    execSync(`mkdir -p node_modules/@acme/ui/plugin && echo x > node_modules/@acme/ui/plugin/a.txt && ${code} && ${code}`, { cwd: dir, shell: '/bin/sh' });
    expect(readdirSync(join(dir, '.vibe/plugins/acme-ui'))).toEqual(['a.txt']);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('flow page "What next"', () => {
  test.each(cases.map((item) => [JSON.stringify(item.answers), item]))('%s has filled next steps', (_, { answers }) => {
    const items = engine.nextSteps(data, answers);
    expect(items.length).toBeGreaterThanOrEqual(3);
    for (const item of items) expect(`${item.title} ${item.text} ${item.href ?? ''}`).not.toMatch(/\{[A-Za-z]/);
    for (const item of items) if (item.href) expect(item.href).toMatch(/^https:\/\//);
  });
});
