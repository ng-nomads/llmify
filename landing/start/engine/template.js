/**
 * Templates in the data files. "{pkg}" gives the value of pkg, "{dist|quote}" gives it as a shell word.
 * A name can be a value of the block (such as source), "notes.<slot>" (the agent notes),
 * a derived value (see derived.js), a constant of paths.json "vars", or an answer.
 */
import { agentNotes } from './agents.js';
import { DERIVED } from './derived.js';
import { quote } from './shell.js';

const PLACEHOLDER = /\{([A-Za-z][\w.]*)(?:\|(\w+))?\}/g;
const FILTERS = { quote: (value) => quote(value) };

/** What a template can read: the data, the answers, and the values of one block. */
export const makeScope = (data, answers, extra = {}) => ({ data, answers, extra });

/** The same scope with more block values. */
export const withExtra = (scope, extra) => ({ ...scope, extra: { ...scope.extra, ...extra } });

/** The value of one name. A missing answer gives an empty text. */
export function lookup(key, scope) {
  if (key in scope.extra) return scope.extra[key];
  if (key.startsWith('notes.')) return agentNotes(scope, key.slice('notes.'.length));
  if (Object.hasOwn(DERIVED, key)) return DERIVED[key](scope);
  const constants = scope.data.paths.vars ?? {};
  if (Object.hasOwn(constants, key)) return constants[key];
  return scope.answers[key] ?? '';
}

/** Fills a template. A list of lines becomes one text with a line break between the lines. */
export function fill(template, scope) {
  const text = Array.isArray(template) ? template.join('\n') : template;
  return text.replace(PLACEHOLDER, (_, key, filter) => {
    const value = String(lookup(key, scope));
    return filter ? FILTERS[filter](value) : value;
  });
}

/**
 * A text of a step, such as a question or a summary. It is a template, or an object:
 * { "template": "{url}" } | { "from": "role", "labels": { value: label } } | { "filled": { key: label } },
 * each with an optional "empty" text for an empty result. `defaultKey` is the answer that "labels" reads.
 */
export function textOf(spec, scope, defaultKey) {
  if (spec === undefined) return undefined;
  if (typeof spec === 'string') return fill(spec, scope);
  return pickText(spec, scope, defaultKey) || fill(spec.empty ?? '', scope);
}

function pickText(spec, scope, defaultKey) {
  if (spec.template !== undefined) return fill(spec.template, scope);
  if (spec.labels) return spec.labels[scope.answers[spec.from ?? defaultKey]] ?? '';
  if (spec.filled) return filledLabels(spec.filled, scope.answers);
  return '';
}

/** The labels of the filled answers, joined by commas. */
function filledLabels(labels, answers) {
  return Object.entries(labels).filter(([key]) => answers[key]).map(([, label]) => label).join(', ');
}
