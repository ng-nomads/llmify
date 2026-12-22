/** Tests for the plugin files and the plugin package. */
import { describe, expect, test } from 'vitest';
import { makePluginFiles, readAgents } from '../../src/plugin/make-plugin-files.js';
import { makePluginPackage, readPeerRange } from '../../src/plugin/make-plugin-package.js';
import { library } from '../support/consumer-library.js';

describe('plugin', () => {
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
