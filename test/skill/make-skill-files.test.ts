/** Tests for the agent skill files and their size. */
import { describe, expect, test } from 'vitest';
import { makePluginFiles } from '../../src/plugin/make-plugin-files.js';
import { makeSkillFiles, writeDescription } from '../../src/skill/make-skill-files.js';
import { measureSkill } from '../../src/skill/measure-skill.js';
import { library } from '../support/consumer-library.js';

describe('skill', () => {
  test('the skill has valid front matter and a reference per item', () => {
    const files = makeSkillFiles(library);
    const skill = files.get('acme-ui/SKILL.md') as string;
    expect(skill).toMatch(/^---\nname: acme-ui\ndescription: "Use for any task with [^\n]*"\nmetadata:\n/);
    expect(files.size).toBe(library.items.length + 1);
    const names = [...skill.matchAll(/^- ([a-z0-9/-]+)(:|$)/gm)].map((match) => match[1]);
    expect(names).toEqual(library.items.map((item) => item.slug));
    expect(names).toContain('tooltip/tooltip');
  });

  test('the description has the tasks, the selector prefix and the selectors, so that agents pick the skill', () => {
    const description = writeDescription(library);
    expect(description).toMatch(/fix, review or migrate/);
    expect(description).toContain('(selectors acme-*)');
    expect(description).toContain('acme-text-field');
    expect(description).toContain('ConfirmDialog');
  });

  test('the words of the library team come before the names, so that the limit cannot cut them', () => {
    const description = writeDescription(library, 'Also for the old aal-* components.');
    expect(description.indexOf('aal-*')).toBeGreaterThan(-1);
    expect(description.indexOf('aal-*')).toBeLessThan(description.indexOf('Has:'));
    expect(makeSkillFiles(library, { useWhen: 'Also for ADS.' }).get('acme-ui/SKILL.md')).toContain('Also for ADS.');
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
});
