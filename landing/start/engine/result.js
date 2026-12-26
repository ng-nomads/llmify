/**
 * The result screen from paths.json: the first path whose `when` matches the answers gives the groups.
 * A group is { heading, intro?, blocks }. A block is { title, label?, code?, note? }.
 */
import { agentInstallBlocks, skillsFolders } from './agents.js';
import { matches } from './conditions.js';
import { command, flag, quote } from './shell.js';
import { fill, makeScope, withExtra } from './template.js';

/** The id and the path that match the answers, or undefined. */
export function findPath(data, answers) {
  return Object.entries(data.paths.paths).find(([, path]) => matches(path.when, answers));
}

/** The groups of the result for these answers. */
export function resultGroups(data, answers) {
  const found = findPath(data, answers);
  if (!found) throw new Error(`No path in paths.json matches ${JSON.stringify(answers)}`);
  const scope = makeScope(data, answers);
  return found[1].groups.filter((group) => matches(group.when, answers)).map((group) => buildGroup(group, scope));
}

function buildGroup(group, scope) {
  const result = { heading: fill(group.heading, scope) };
  if (group.intro) result.intro = fill(group.intro, scope);
  result.blocks = group.blocks.flatMap((spec) => buildBlocks(spec, scope));
  return result;
}

/** A block spec gives no block (its `when` does not match), one block, or more (an insert). */
function buildBlocks(spec, scope) {
  if (!matches(spec.when, scope.answers)) return [];
  if (spec.insert) return insertBlocks(spec, scope);
  return [buildBlock(spec, scope)];
}

/** "agentInstall" gives one block per agent; another name gives the shared block of paths.json "blocks". */
function insertBlocks({ insert, when, ...values }, scope) {
  const filled = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, fill(value, scope)]));
  const inner = withExtra(scope, filled);
  if (insert === 'agentInstall') return agentInstallBlocks(inner);
  return buildBlocks(scope.data.paths.blocks[insert], inner);
}

function buildBlock(spec, scope) {
  const block = { title: fill(spec.title, scope) };
  if (spec.label) block.label = fill(spec.label, scope);
  const code = blockCode(spec, scope);
  if (code !== undefined) block.code = code;
  if (spec.note) block.note = fill(spec.note, scope);
  return block;
}

/** The code of a block: a command (word list), or a template, once or once per skills folder. */
function blockCode(spec, scope) {
  if (spec.command) return command(commandWords(spec.command, scope));
  if (spec.code === undefined) return undefined;
  if (spec.forEach === 'skillsFolder') return codePerFolder(spec.code, scope);
  return fill(spec.code, scope);
}

function codePerFolder(code, scope) {
  return skillsFolders(scope).map((folder) => fill(code, withExtra(scope, { skillsFolder: folder }))).join('\n');
}

/** The words of a command. See paths.schema.json for the kinds of word. */
function commandWords(specs, scope) {
  return specs.flatMap((spec) => commandWord(spec, scope));
}

function commandWord(spec, scope) {
  if (typeof spec === 'string') return [fill(spec, scope)];
  if (spec.quote !== undefined) return [quote(fill(spec.quote, scope))];
  if (spec.use) return commandWords(scope.data.paths.wordSets[spec.use], scope);
  const value = fill(spec.value, scope);
  return value ? flag(spec.flag, value) : [];
}
