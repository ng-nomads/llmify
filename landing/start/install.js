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

export function useBlock(answers, name, sourceKind) {
  const names = { claude: sourceKind === 'skill' ? `/${name}` : `/${name}:${name}`, codex: `$${name}`, vibe: `/${name}` };
  const onlyClaude = answers.agents.length === 1 && answers.agents[0] === 'claude';
  return {
    title: 'Make the agent use it in each session',
    label: onlyClaude ? 'Add to CLAUDE.md' : 'Add to AGENTS.md',
    code: `For all UI work with ${answers.pkg}, use the ${name} skill.`,
    note: `${onlyClaude ? '' : 'Claude Code reads CLAUDE.md: add the line there, or put @AGENTS.md in it. '}To be sure in one prompt, start the prompt with the skill name: ${answers.agents.map((a) => `${AGENTS[a]} ${names[a]}`).join(', ')}.`,
  };
}

