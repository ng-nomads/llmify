/** The README of the plugin: how to install it from the npm package, or from a GitHub repository. */
import type { Library } from '../library/read-library.js';

export function writePluginReadme(library: Library, name: string, repo?: string): string {
  const source = repo ?? `./node_modules/${library.name}/plugin`;
  return `# ${name}

An agent skill for the Angular library \`${library.name}\` ${library.version}. Your coding agent gets the correct imports, inputs, outputs and examples of ${library.items.length} items.
${repo ? '' : `\nInstall \`${library.name}\` first, then run these commands in the folder of your app.\n`}
## Claude Code

\`\`\`sh
claude plugin marketplace add ${source}
claude plugin install ${name}@${name}
\`\`\`

## Codex

\`\`\`sh
codex plugin marketplace add ${source}
codex plugin add ${name}@${name}
\`\`\`

## Other agents

Copy \`skills/${name}\` into the skills folder of your agent, for example \`.agents/skills/\`.

---

Made by [llmify](https://github.com/ng-nomads/llmify). Do not change the files by hand: run \`llmify plugin\` again.
`;
}
