/** The README of the plugin: how to install it from an npm package (the library or its own package), or from a GitHub repository, in each chosen agent. */
import type { Library } from '../library/read-library.js';
import type { Agent } from './make-plugin-files.js';

export interface ReadmeOptions {
  repo?: string;
  agents: readonly Agent[];
  /** The npm package with the plugin, when it is not the library. */
  pluginPackage?: string;
}

export function writePluginReadme(library: Library, name: string, { repo, agents, pluginPackage }: ReadmeOptions): string {
  const carrier = pluginPackage ?? library.name;
  const source = repo ?? `./node_modules/${carrier}/plugin`;
  const sections = agents.map((agent) => SECTIONS[agent](name, source, library.name, repo));
  return `# ${name}

An agent skill for the Angular library \`${library.name}\` ${library.version}. Your coding agent gets the correct imports, inputs, outputs and examples of ${library.items.length} items.
${repo ? '' : `\n${writeInstallLine(library.name, carrier)}\n`}
${sections.join('\n')}
${writeUseSection(name, library.name, agents)}
## Other agents

Copy \`skills/${name}\` into the skills folder of your agent, for example \`.agents/skills/\`.

---

Made by [llmify](https://github.com/ng-nomads/llmify). Do not change the files by hand: run \`llmify plugin\` again.
`;
}

/** How to start the skill by name, and the line that makes the agent use it without the name. */
function writeUseSection(name: string, packageName: string, agents: readonly Agent[]): string {
  const commands: Record<Agent, string> = { claude: `Claude Code: \`/${name}:${name}\``, codex: `Codex: \`$${name}\``, vibe: `Mistral Vibe: \`/${name}:${name}\`` };
  return `## Use the skill

The agent uses the skill when a task names \`${packageName}\` or one of its items. To be sure, start the prompt with its name:

${agents.map((agent) => `- ${commands[agent]}`).join('\n')}

For each session without the name, add this line to \`CLAUDE.md\` or \`AGENTS.md\` of your app: "For all UI work with ${packageName}, use the ${name} skill."
`;
}

/** The first command for the user: the library, and the plugin package when it is another package. */
function writeInstallLine(library: string, carrier: string): string {
  if (carrier === library) return `Install \`${library}\` first, then run these commands in the folder of your app.`;
  return `Install the plugin package first: \`npm install --save-dev ${carrier}\`. Then run these commands in the folder of your app.`;
}

type Section = (name: string, source: string, packageName: string, repo?: string) => string;

const SECTIONS: Record<Agent, Section> = {
  claude: (name, source, packageName) => `## Claude Code

\`\`\`sh
claude plugin marketplace add ${source}
claude plugin install ${name}@${name}
\`\`\`

Claude Code keeps a copy of each version. After each update of \`${packageName}\`, run \`claude plugin update ${name}@${name}\` and restart Claude Code.
`,
  codex: (name, source, packageName) => `## Codex

\`\`\`sh
codex plugin marketplace add ${source}
codex plugin add ${name}@${name}
\`\`\`

After each update of \`${packageName}\`, run the two commands again, so that Codex reads the new version.
`,
  vibe: (name, source, packageName, repo) => `## Mistral Vibe

Vibe 3 has no install command: copy the plugin into \`.vibe/plugins/\` of your app (or \`~/.vibe/plugins/\` for all projects), then run \`/reload-plugins\` in Vibe.

\`\`\`sh
${repo ? `git clone https://github.com/${repo} .vibe/plugins/${name}` : `rm -rf .vibe/plugins/${name}\nmkdir -p .vibe/plugins\ncp -R ${source} .vibe/plugins/${name}`}
\`\`\`

${repo ? 'Run `git pull` in that folder' : 'Run the three commands again'} after each update of \`${packageName}\`.
`,
};
