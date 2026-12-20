/** The README of the plugin repository: how to install it. */
import type { Library } from '../library/read-library.js';

export function writePluginReadme(library: Library, name: string, repo = '<owner>/<repo>'): string {
  return `# ${name}

An agent skill for the Angular library \`${library.name}\` ${library.version}. Your coding agent gets the correct imports, inputs, outputs and examples of ${library.items.length} items.

## Claude Code

\`\`\`sh
claude plugin marketplace add ${repo}
claude plugin install ${name}@${name}
\`\`\`

## Codex

\`\`\`sh
codex plugin marketplace add ${repo}
codex plugin add ${name}@${name}
\`\`\`

## Other agents

Copy \`skills/${name}\` into the skills folder of your agent, for example \`.agents/skills/\`.

---

Made by [llmify](https://github.com/ng-nomads/llmify). Do not change the files by hand: run \`llmify plugin\` again.
`;
}
