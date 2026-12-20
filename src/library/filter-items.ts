/**
 * The `--include` and `--exclude` patterns. A pattern is the class name, the selector or the file name of
 * an item, its import path, or its kind (`kind:pipe`). `*` stands for any text. Upper and lower case are the same.
 */
import type { LibraryItem } from './read-library.js';

export interface FilterOptions {
  /** Keep only these items. */
  include?: string[];
  /** Leave out these items. Wins over `include`. */
  exclude?: string[];
}

type Matcher = (item: LibraryItem) => boolean;

/** A pattern that matches nothing is an error: it is a typing error, or the item has a new name. */
export function filterItems(items: LibraryItem[], { include = [], exclude = [] }: FilterOptions): LibraryItem[] {
  const included = readMatchers('--include', include, items);
  const excluded = readMatchers('--exclude', exclude, items);
  return items.filter((item) => (included.length === 0 || included.some((matches) => matches(item))) && !excluded.some((matches) => matches(item)));
}

function readMatchers(flag: string, values: string[], items: LibraryItem[]): Matcher[] {
  const patterns = splitPatterns(values);
  const matchers = patterns.map(toMatcher);
  const unused = patterns.filter((_, index) => !items.some(matchers[index] as Matcher));
  if (unused.length > 0) throw new Error(`${flag} matches no item: ${unused.join(', ')}`);
  return matchers;
}

/** `a,b` is two patterns. */
const splitPatterns = (values: string[]): string[] => values.flatMap((value) => value.split(',')).map((value) => value.trim()).filter(Boolean);

function toMatcher(pattern: string): Matcher {
  const source = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  const expression = new RegExp(`^${source}$`, 'i');
  return (item) => listNames(item).some((name) => expression.test(name));
}

function listNames({ slug, api }: LibraryItem): string[] {
  const selectors = api.selector?.split(',').map((selector) => selector.trim()) ?? [];
  return [api.name, slug, slug.split('/').pop(), `kind:${api.kind}`, ...selectors, api.pipeName, api.importPath].filter((name): name is string => Boolean(name));
}
