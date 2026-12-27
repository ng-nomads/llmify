import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { readCliOptions } from '../../src/cli/read-cli-options.js';
import { runMake } from '../../src/cli/run-make.js';
import { makePluginFiles } from '../../src/plugin/make-plugin-files.js';
import { makeSkillFiles } from '../../src/skill/make-skill-files.js';
import { makeTarGz } from '../../src/well-known/make-tar-gz.js';
import { makeWellKnownFiles } from '../../src/well-known/make-well-known-files.js';
import { library, root, useTempFolder } from '../support/consumer-library.js';

const folder = useTempFolder();

const tar = (...args: string[]): string => execFileSync('tar', args, { encoding: 'utf8' });

function run(command: 'skill' | 'plugin', ...more: string[]): void {
  runMake(command, readCliOptions([command, '--package', '@acme/ui', '--root', root, '--out', join(folder(), command), ...more]));
}

describe('well-known files', () => {
  test('the index names the skill and has the digest of the archive', () => {
    run('skill', '--well-known', join(folder(), 'site'));
    const base = join(folder(), 'site/.well-known/agent-skills');
    const index = JSON.parse(readFileSync(join(base, 'index.json'), 'utf8'));
    expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    const [skill] = index.skills;
    expect(skill).toMatchObject({ name: 'acme-ui', type: 'archive', url: 'acme-ui.tar.gz' });
    const archive = readFileSync(join(base, skill.url));
    expect(skill.digest).toBe(`sha256:${createHash('sha256').update(archive).digest('hex')}`);
    const skillText = readFileSync(join(folder(), 'skill/acme-ui/SKILL.md'), 'utf8');
    expect(skillText).toContain(`name: ${skill.name}\n`);
    expect(skillText).toContain(`description: ${JSON.stringify(skill.description)}\n`);
    expect(skill.description.length).toBeLessThanOrEqual(1024);
  });

  test('the archive has the files of the skill, with SKILL.md at its root', () => {
    run('skill', '--well-known', join(folder(), 'site'));
    const archive = join(folder(), 'site/.well-known/agent-skills/acme-ui.tar.gz');
    const paths = tar('-tzf', archive).trim().split('\n');
    const expected = [...makeSkillFiles(library).keys()].map((path) => path.replace('acme-ui/', ''));
    expect(paths).toEqual(expected.sort());
    expect(paths).toContain('SKILL.md');
    expect(tar('-xzOf', archive, 'SKILL.md')).toBe(makeSkillFiles(library).get('acme-ui/SKILL.md'));
  });

  test('the skill and the plugin command give the same bytes on each run', () => {
    expect(makeWellKnownFiles(makePluginFiles(library))).toEqual(makeWellKnownFiles(makeSkillFiles(library)));
    expect(makeWellKnownFiles(makeSkillFiles(library))).toEqual(makeWellKnownFiles(makeSkillFiles(library)));
  });

  test('a long path goes into the prefix field', () => {
    const path = `references/${'a'.repeat(60)}/${'b'.repeat(60)}.md`;
    const archive = join(folder(), 'long.tar.gz');
    writeFileSync(archive, makeTarGz(new Map([[path, 'x']])));
    expect(tar('-tzf', archive).trim()).toBe(path);
  });

  test('without the flag, there is no .well-known folder', () => {
    run('plugin');
    expect(existsSync(join(folder(), 'plugin/.well-known'))).toBe(false);
    expect(existsSync(join(folder(), '.well-known'))).toBe(false);
  });
});
