/**
 * The template slots and public signals of one item. mcpify gives them when the
 * library has an ngcode component manifest (mcpify 1.2 and later). The types are
 * local, so llmify also builds with an older mcpify: then the fields are not
 * there and the sections are empty.
 */
import type { ApiItem, Example } from '@ng-nomads/mcpify';
import { oneLine } from './markdown.js';

interface ContextProperty { name: string; type?: string }

interface TemplateSlot {
  property: string;
  locator?: string;
  locatorKind?: 'type' | 'ref';
  contextType?: string;
  context?: ContextProperty[];
  description?: string;
}

interface SignalMember { name: string; type?: string; writable?: boolean; description?: string }

/** The fields that mcpify adds from the ngcode manifest. */
type ManifestFields = { templateSlots?: TemplateSlot[]; signals?: SignalMember[] };

const withText = (line: string, text?: string): string => (text?.trim() ? `${line}: ${oneLine(text)}` : line);

/** One line per template slot: the `<ng-template>` tag to write and the context type. */
export function writeTemplateSlotLines(api: ApiItem, items: ApiItem[]): string[] {
  return ((api as ApiItem & ManifestFields).templateSlots ?? []).map((slot) => {
    const name = readLocatorName(slot, items);
    const foundBy = !name && slot.locator ? ` found by \`${slot.locator}\`` : '';
    const context = writeContext(slot);
    return withText(`- \`${writeTemplateTag(slot, name)}\`${foundBy}${context ? ` with context \`${context}\`` : ''}`, slot.description);
  });
}

/** One line per public signal. */
export function writeSignalLines(api: ApiItem): string[] {
  return ((api as ApiItem & ManifestFields).signals ?? []).map((signal) =>
    withText(`- \`${signal.name}: ${oneLine(signal.type ?? 'unknown')}\`${signal.writable ? ' (writable)' : ''}`, signal.description));
}

/** The SCSS of an example from the ngcode manifest, when it has one. */
export const readScss = (example: Example): string | undefined => (example as Example & { scss?: string }).scss;

/** `#footer` for a template ref name; the attribute of the directive selector for a directive class. */
function readLocatorName(slot: TemplateSlot, items: ApiItem[]): string | undefined {
  const locator = slot.locator ?? '';
  if (slot.locatorKind === 'ref') return `#${locator.replace(/^['"`]|['"`]$/g, '')}`;
  return items.find((item) => item.name === locator)?.selector?.match(/^\[([^\]=]+)\]$/)?.[1];
}

function writeTemplateTag(slot: TemplateSlot, name: string | undefined): string {
  const lets = (slot.context ?? []).map((property) => (property.name === '$implicit' ? 'let-value' : `let-${property.name}="${property.name}"`));
  return `<ng-template${[name, ...lets].filter(Boolean).map((part) => ` ${part}`).join('')}>`;
}

function writeContext(slot: TemplateSlot): string {
  const properties = (slot.context ?? []).map((property) => `${property.name}${property.type ? `: ${property.type}` : ''}`).join('; ');
  return [slot.contextType, properties ? `{ ${properties} }` : ''].filter(Boolean).join(' ');
}
