/** Everything that comes from agents.json: the chosen agents, their notes, names and install commands. */
import { fill, withExtra } from './template.js';

/** The chosen agents, in the order of agents.json. */
export function chosenAgents({ data, answers }) {
  const chosen = answers.agents ?? [];
  return data.agents.filter((agent) => chosen.includes(agent.id));
}

/** The different values of one key of the agents, in agent order. */
export const distinctValues = (agents, key) => [...new Set(agents.map((agent) => agent[key]))];

/** The notes of the chosen agents for one slot, each with a space before it. Empty when no agent has one. */
export function agentNotes(scope, slot) {
  return chosenAgents(scope)
    .filter((agent) => agent.notes?.[slot])
    .map((agent) => ` ${agent.notes[slot]}`)
    .join('');
}

/** "Claude Code /acme-ui, Codex $acme-ui": how to run the skill by name. The block value `run` is skill or plugin. */
export function runByName(scope) {
  return chosenAgents(scope)
    .map((agent) => `${agent.name} ${fill(agent.runByName[scope.extra.run], scope)}`)
    .join(', ');
}

/** The skills folders of the chosen agents: one per folder, in agent order. */
export const skillsFolders = (scope) => distinctValues(chosenAgents(scope), 'skillsFolder');

/** The memory files of the chosen agents, in agent order. */
export const memoryFiles = (scope) => distinctValues(chosenAgents(scope), 'memoryFile');

/** One install block per chosen agent. The block values `source` and `sourceKind` say where the plugin is. */
export function agentInstallBlocks(scope) {
  return chosenAgents(scope).map((agent) => {
    const install = agent.install[scope.extra.sourceKind];
    return { title: agent.name, code: fill(install.code, scope), note: fill(install.note, scope) };
  });
}

/** The install blocks for a given list of agent ids, a source, a plugin name and a source kind. */
export function installBlocksFor(scope, agentIds, source, name, sourceKind) {
  const inner = withExtra({ ...scope, answers: { ...scope.answers, agents: agentIds } }, { source, name, sourceKind });
  return agentInstallBlocks(inner);
}
