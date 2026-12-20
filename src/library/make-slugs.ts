/**
 * The file of each item, without `.md`: the folder of its import path and its short name.
 *   `@acme/ui`       `<acme-button>`     -> `acme-button`
 *   `@acme/ui/card`  `CardComponent`     -> `card/card`
 * The short name is the element selector, else the class name without its kind.
 */
import type { ApiItem } from '@ng-nomads/mcpify';

const ELEMENT_SELECTOR = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export function toKebabCase(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The class name without its kind. */
export const toShortName = (name: string): string => name.replace(/(?<=.)(Component|Directive|Pipe|Service)$/, '');

export function makeSlugs(items: ApiItem[], libraryName: string): string[] {
  const used = new Set<string>();
  return items.map((api) => {
    const fileName = readFileName(api);
    const base = readFolder(api, libraryName) + fileName;
    const classNames = [toShortName(api.name), api.name].map(toKebabCase).filter((name) => name !== fileName);
    const slug = findFreeSlug([base, ...classNames.map((name) => `${base}--${name}`)], used);
    used.add(slug);
    return slug;
  });
}

/** `@acme/ui/forms/date` -> `forms/date/`. The main entry point has no folder. */
function readFolder({ importPath }: ApiItem, libraryName: string): string {
  if (!importPath?.startsWith(`${libraryName}/`)) return '';
  const parts = importPath.slice(libraryName.length + 1).split('/').map(toKebabCase).filter(Boolean);
  return parts.map((part) => `${part}/`).join('');
}

const readFileName = (api: ApiItem): string => (api.selector && ELEMENT_SELECTOR.test(api.selector) ? api.selector : toKebabCase(toShortName(api.name)));

/** The first free name. Two items in one folder can have the same selector, so the next names have the class name. */
function findFreeSlug(names: string[], used: Set<string>): string {
  const free = names.find((name) => !used.has(name));
  if (free) return free;
  let count = 2;
  while (used.has(`${names[0]}-${count}`)) count += 1;
  return `${names[0]}-${count}`;
}
