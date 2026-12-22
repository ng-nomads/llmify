/**
 * The `package.json` of a plugin package, for example `@acme/ui-ai`, that ships the plugin without the library.
 *
 * The peer dependency ties the plugin to its version of the library. When an app has `@acme/ui` 1.2.x and
 * `@acme/ui-ai` 1.3.x, npm reports the conflict, so the agent never reads docs of the wrong version.
 */
import type { Library } from '../library/read-library.js';

export interface PluginPackageOptions {
  /** The name of the plugin package, for example `@acme/ui-ai`. */
  name: string;
  /** The version of the plugin package (default: the version of the library). */
  version?: string;
}

export function makePluginPackage(library: Library, { name, version }: PluginPackageOptions): string {
  const manifest = {
    name,
    version: version ?? library.version,
    description: `Agent plugin for ${library.name}: the skill for Claude Code, Codex and Mistral Vibe.`,
    ...(library.license && { license: library.license }),
    files: ['plugin'],
    peerDependencies: { [library.name]: readPeerRange(library.version) },
    keywords: ['agent-skill', 'claude-plugin', 'angular'],
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** The same major and minor version: `1.2.3` gives `1.2.x`. A patch has the same API, so it needs no new plugin. */
export function readPeerRange(version: string): string {
  const match = /^(\d+)\.(\d+)\./.exec(version);
  return match ? `${match[1]}.${match[2]}.x` : version;
}
