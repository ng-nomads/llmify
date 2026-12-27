/** The Markdown of one exported item. The llms pages and the skill references use the same text. */
import { isExampleOf, writeUsage, type ApiItem, type Example } from '@ng-nomads/mcpify';
import type { Library, LibraryItem } from './read-library.js';
import { codeBlock, joinBlocks, listSection, oneLine, summarize } from './markdown.js';
import { findTypes, usePublicNames } from './find-types.js';
import { readScss, writeSignalLines, writeTemplateSlotLines } from './write-template-slots.js';

type Input = ApiItem['inputs'][number];
type Output = ApiItem['outputs'][number];
type Method = ApiItem['methods'][number];

/** Angular calls these methods (lifecycle, forms, pipes). An app does not. */
const FRAMEWORK_METHOD = /^(ng[A-Z]\w*|writeValue|registerOn\w+|setDisabledState|validate|transform)$/;

/** The text that mcpify gives for a default that is not a plain value. */
const COMPUTED_DEFAULT = 'computed';

export function describeItem(library: Library, { api }: LibraryItem, level = 1): string {
  const heading = '#'.repeat(level + 1);
  const outputs = api.outputs.filter((output) => !output.fromModel);
  const types = findTypes(library.model, [...api.inputs, ...outputs].map((member) => member.type), api.importPath);
  return usePublicNames(library.model, joinBlocks([
    `${'#'.repeat(level)} ${api.name}`,
    api.description?.trim(),
    writeFacts(library, api),
    listSection(`${heading} Inputs`, api.inputs.map(writeInput)),
    listSection(`${heading} Outputs`, outputs.map(writeOutput)),
    listSection(`${heading} Content slots`, api.slots.map((slot) => withText(slot.selector === '*' ? '- Default slot' : `- \`${slot.selector}\``, slot.description))),
    listSection(`${heading} Template slots (ng-template)`, writeTemplateSlotLines(api, library.model.items)),
    listSection(`${heading} Public signals`, writeSignalLines(api)),
    listSection(`${heading} Methods`, listMethods(api).map((method) => withText(`- \`${oneLine(method.signature)}\``, summarize(method.description)))),
    types.length > 0 ? `${heading} Types\n\n${codeBlock('ts', types.join('\n\n'))}` : '',
    writeExamples(library, api, heading),
  ]));
}

function writeFacts(library: Library, api: ApiItem): string {
  const usage = writeUsage(library.model, api);
  return [
    `- Import: \`import { ${usage.importName} } from '${usage.importPath}';\``,
    api.selector && `- Selector: \`${oneLine(api.selector)}\``,
    api.pipeName && `- Pipe name: \`${api.pipeName}\``,
    `- Kind: ${api.kind}`,
    isForeignBase(library, api) && `- Extends: \`${api.extends}\`. Its inputs and outputs also work here, also when they are not in this file.`,
    usage.importName !== api.name && `- Not standalone: import \`${usage.importName}\``,
    ...writeSameSelector(library, api),
    api.deprecated !== undefined && `- Deprecated: ${oneLine(api.deprecated) || 'do not use it in new code'}`,
  ].filter(Boolean).join('\n');
}

/** Angular gives an error or a wrong result when one component imports two items with the same selector. */
function writeSameSelector(library: Library, api: ApiItem): string[] {
  if (!api.selector) return [];
  const others = library.items.filter((other) => other.api !== api && other.api.selector === api.selector);
  return others.map(({ api: other }) => `- Same selector as: \`${other.name}\` from \`${other.importPath}\`. Import only one of them.`);
}

/** A base class that is not in the public API, often from another package. */
const isForeignBase = (library: Library, api: ApiItem): boolean => api.extends !== undefined && !library.model.items.some((other) => other.name === api.extends);

function writeInput(input: Input): string {
  const isKnown = input.defaultValue !== undefined && input.defaultValue !== COMPUTED_DEFAULT;
  const value = !isKnown ? '' : ` = ${oneLine(input.defaultValue as string)}`;
  const marks = [input.required && 'required', input.api === 'model' && 'two-way', input.deprecated !== undefined && 'deprecated'].filter(Boolean);
  const name = `- \`${input.name}: ${oneLine(input.type ?? 'unknown')}${value}\``;
  return withText(marks.length > 0 ? `${name} (${marks.join(', ')})` : name, input.description);
}

const writeOutput = (output: Output): string => withText(`- \`${output.name}: ${oneLine(output.type ?? 'unknown')}\``, output.description);

const withText = (line: string, text?: string): string => (text?.trim() ? `${line}: ${oneLine(text)}` : line);

/** A service is its methods. In other items most public methods are for the template, so only the ones with a description stay. */
function listMethods(api: ApiItem): Method[] {
  if (api.kind === 'service') return api.methods.filter((method) => !FRAMEWORK_METHOD.test(method.name));
  return api.methods.filter((method) => method.description?.trim() && !FRAMEWORK_METHOD.test(method.name));
}

/** The written examples of the library, or one made from the API. */
function writeExamples(library: Library, api: ApiItem, heading: string): string {
  const written = library.model.examples.filter((example) => isExampleOf(example, api) && (example.html || example.ts));
  if (written.length > 0) return joinBlocks([`${heading} Examples`, ...written.map((example) => writeExample(example, heading))]);
  return joinBlocks([`${heading} Example`, 'Made from the API. Replace the sample values.', codeBlock('ts', writeUsage(library.model, api).code)]);
}

function writeExample(example: Example, heading: string): string {
  return joinBlocks([
    `${heading}# ${oneLine(example.title)}`,
    example.description?.trim(),
    example.html && codeBlock('html', example.html),
    example.ts && codeBlock('ts', example.ts),
    readScss(example) && codeBlock('scss', readScss(example) as string),
  ]);
}
