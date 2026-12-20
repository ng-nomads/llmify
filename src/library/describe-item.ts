/** The Markdown of one exported item. The llms pages and the skill references use the same text. */
import { writeUsage, type ApiItem, type Example } from '@ng-nomads/mcpify';
import type { Library, LibraryItem } from './read-library.js';
import { codeBlock, joinBlocks, listSection, oneLine, summarize } from './markdown.js';
import { findTypes } from './find-types.js';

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
  const types = findTypes(library.model, [...api.inputs, ...outputs].map((member) => member.type));
  return joinBlocks([
    `${'#'.repeat(level)} ${api.name}`,
    api.description?.trim(),
    writeFacts(library, api),
    listSection(`${heading} Inputs`, api.inputs.map(writeInput)),
    listSection(`${heading} Outputs`, outputs.map(writeOutput)),
    listSection(`${heading} Content slots`, api.slots.map((slot) => withText(slot.selector === '*' ? '- Default slot' : `- \`${slot.selector}\``, slot.description))),
    listSection(`${heading} Methods`, listMethods(api).map((method) => withText(`- \`${oneLine(method.signature)}\``, summarize(method.description)))),
    types.length > 0 ? `${heading} Types\n\n${codeBlock('ts', types.join('\n\n'))}` : '',
    writeExamples(library, api, heading),
  ]);
}

function writeFacts(library: Library, api: ApiItem): string {
  const usage = writeUsage(library.model, api);
  return [
    `- Import: \`import { ${usage.importName} } from '${usage.importPath}';\``,
    api.selector && `- Selector: \`${oneLine(api.selector)}\``,
    api.pipeName && `- Pipe name: \`${api.pipeName}\``,
    `- Kind: ${api.kind}`,
    usage.importName !== api.name && `- Not standalone: import \`${usage.importName}\``,
    api.deprecated !== undefined && `- Deprecated: ${oneLine(api.deprecated) || 'do not use it in new code'}`,
  ].filter(Boolean).join('\n');
}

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
  const written = library.model.examples.filter((example) => example.itemName === api.name && (example.html || example.ts));
  if (written.length > 0) return joinBlocks([`${heading} Examples`, ...written.map((example) => writeExample(example, heading))]);
  return joinBlocks([`${heading} Example`, 'Made from the API. Replace the sample values.', codeBlock('ts', writeUsage(library.model, api).code)]);
}

function writeExample(example: Example, heading: string): string {
  return joinBlocks([
    `${heading}# ${oneLine(example.title)}`,
    example.description?.trim(),
    example.html && codeBlock('html', example.html),
    example.ts && codeBlock('ts', example.ts),
  ]);
}
