/**
 * Derived values: names that templates can use, computed from the answers and agents.json.
 * One function for each name. To add a name, add a function and put it in DERIVED.
 */
import { chosenAgents, memoryFiles, runByName } from './agents.js';

/** `dist/ui/` -> `dist/ui`. A leading slash stays. */
export const trimFolder = (folder) => folder.replace(/(.)\/+$/, '$1');

/** `dist/ui` and `@acme/ui-ai` -> `dist/ui-ai`: the plugin package sits next to the library. */
export function siblingFolder(dist, packageName) {
  const parts = trimFolder(dist).split('/');
  parts[parts.length - 1] = packageName.split('/').pop();
  return parts.join('/');
}

/** `@acme/ui` -> `acme-ui`: the default skill name of llmify (package names are lower case). */
export const toSkillName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** `acme/ui-plugin` -> `../ui-plugin`: the clone folder next to the library. */
export const cloneFolder = (repo) => `../${repo.split('/')[1] ?? ''}`;

/** `https://ui.acme.dev` -> `https://ui.acme.dev/llms.txt`. */
export const llmsAddress = (url) => `${url.replace(/\/?$/, '/')}llms.txt`;

/** The chosen agent ids, joined by commas. Empty when all agents are chosen: llmify then makes files for all. */
export function agentsSubset(scope) {
  const chosen = chosenAgents(scope);
  return chosen.length === scope.data.agents.length ? '' : chosen.map((agent) => agent.id).join(',');
}

/** The names that templates can use, each with the function that computes it from a scope. */
export const DERIVED = {
  dist: ({ answers }) => trimFolder(answers.dist ?? ''),
  name: ({ answers }) => toSkillName(answers.pkg ?? ''),
  clone: ({ answers }) => cloneFolder(answers.repo ?? ''),
  pluginDist: ({ answers }) => siblingFolder(answers.dist ?? '', answers.pluginPackage ?? ''),
  llmsAddress: ({ answers }) => llmsAddress(answers.url ?? ''),
  agentsSubset: (scope) => agentsSubset(scope),
  agentNames: (scope) => chosenAgents(scope).map((agent) => agent.name).join(', '),
  memoryFiles: (scope) => memoryFiles(scope).join(' and '),
  runByName: (scope) => runByName(scope),
};
