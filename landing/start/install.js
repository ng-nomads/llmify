/** The commands of an app team for each agent, and the line that makes the agent use the skill. */
export const AGENTS = { claude: 'Claude Code', codex: 'Codex', vibe: 'Mistral Vibe' };

const INSTALL = {
  claude: (source, name) => ({
    title: 'Claude Code',
    code: `claude plugin marketplace add ${source}\nclaude plugin install ${name}@${name}`,
    note: `After each update of the library: claude plugin update ${name}@${name}, then restart Claude Code.`,
  }),
  codex: (source, name) => ({
    title: 'Codex',
    code: `codex plugin marketplace add ${source}\ncodex plugin add ${name}@${name}`,
    note: 'After each update of the library, run the two commands again.',
  }),
  vibe: (source, name, sourceKind) => ({
    title: 'Mistral Vibe',
    code: sourceKind === 'github'
      ? `git clone https://github.com/${source} .vibe/plugins/${name}`
      : `rm -rf .vibe/plugins/${name}\nmkdir -p .vibe/plugins\ncp -R ${source} .vibe/plugins/${name}`,
    note: `Then run /reload-plugins in Vibe. After each update of the library, ${sourceKind === 'github' ? 'run git pull in that folder' : 'run the three commands again'}.`,
  }),
};

/** The commands of an app team for one plugin source. `sourceKind`: 'node_modules' or 'github'. */
export const installBlocks = (agents, source, name, sourceKind) => agents.map((agent) => INSTALL[agent](source, name, sourceKind));

/** The memory file of each agent: Claude Code reads CLAUDE.md, the others read AGENTS.md. */
function memoryFiles(agents) {
  const files = [];
  if (agents.includes('claude')) files.push('CLAUDE.md');
  if (agents.some((agent) => agent !== 'claude')) files.push('AGENTS.md');
  return files;
}

/** Optional: the agent finds the skill in its folder by itself. The line only makes it certain. */
export function useBlock(answers, name, sourceKind) {
  const prefixed = sourceKind === 'skill' ? `/${name}` : `/${name}:${name}`;
  const names = { claude: prefixed, codex: `$${name}`, vibe: prefixed };
  const files = memoryFiles(answers.agents);
  const codex = answers.agents.includes('codex') ? ' Recommended for Codex: from version 0.176, it does not show skill descriptions to the model.' : '';
  return {
    title: 'Optional: make it certain',
    label: `Add to ${files.join(' and ')}`,
    code: `For all UI work with ${answers.pkg}, use the ${name} skill.`,
    note: `Not needed in most cases: the agent finds the skill in its folder and uses it when a task matches it. This line makes the agent use it every time.${codex} For one prompt, start it with the skill name: ${answers.agents.map((a) => `${AGENTS[a]} ${names[a]}`).join(', ')}.`,
  };
}

