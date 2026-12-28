/** The flow engine: the one entry for the page and the test. It reads only the data files. */
import { installBlocksFor } from './agents.js';
import { checkValue } from './checks.js';
import { matches } from './conditions.js';
import { makeScope, textOf } from './template.js';

export { resultGroups, findPath } from './result.js';
export { nextSteps } from './next.js';
export { fill, makeScope, textOf } from './template.js';

/** The data file names, in the folder data/. */
export const DATA_FILES = ['agents.json', 'questions.json', 'paths.json'];

/**
 * Loads the data. `readJson(fileName)` gives the parsed file (a promise or a value):
 * the page uses fetch, the test reads the file.
 */
export async function loadFlowData(readJson) {
  const [agents, questions, paths] = await Promise.all(DATA_FILES.map((file) => readJson(file)));
  return { agents: agents.agents, questions, paths };
}

/** The steps that apply to these answers, in order. */
export const visibleSteps = (data, answers) => data.questions.steps.filter((step) => matches(step.when, answers));

/** A text of a step (question, help, hint, summary) for these answers. */
export const stepText = (data, answers, spec, defaultKey) => textOf(spec, makeScope(data, answers), defaultKey);

/** Checks one field value. Gives true, or the error text. */
export const checkField = (data, field, value, answers) => checkValue(field, value, answers, data.questions.requiredError);

/** The install blocks for some agents and one plugin source. `sourceKind`: a key of "install" in agents.json. */
export const installBlocks = (data, agentIds, source, name, sourceKind) =>
  installBlocksFor(makeScope(data, {}), agentIds, source, name, sourceKind);
