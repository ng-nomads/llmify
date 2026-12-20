/** File names: the element selector (`acme-button`), else the short class name in kebab case (`TooltipDirective` -> `tooltip`). Each name is unique. */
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

export function makeSlugs(items: ApiItem[]): string[] {
  const used = new Set<string>();
  return items.map((api) => {
    const base = api.selector && ELEMENT_SELECTOR.test(api.selector) ? api.selector : toKebabCase(toShortName(api.name));
    const slug = findFreeSlug(base, used);
    used.add(slug);
    return slug;
  });
}

function findFreeSlug(base: string, used: Set<string>): string {
  if (!used.has(base)) return base;
  let count = 2;
  while (used.has(`${base}-${count}`)) count += 1;
  return `${base}-${count}`;
}
