/** Reads one Angular library with mcpify and keeps the items that an app can use. */
import { readFileSync } from 'node:fs';
import { collectLibrary, type ApiItem, type CollectOptions, type LibraryModel } from '@ng-nomads/mcpify';
import { filterItems, type FilterOptions } from './filter-items.js';
import { makeSlugs } from './make-slugs.js';

/** What to read: an installed package (`packageName`) or a built package folder (`packageFolder`). */
export type ReadOptions = Pick<CollectOptions, 'packageName' | 'packageFolder' | 'root' | 'docsDirs'> & FilterOptions;

/** One exported item. `slug` is its file without `.md`: `acme-button`, or `card/card` for `@acme/ui/card`. */
export interface LibraryItem {
  slug: string;
  api: ApiItem;
}

export interface Library {
  name: string;
  version: string;
  description: string;
  license?: string;
  items: LibraryItem[];
  model: LibraryModel;
}

/** The kinds that get a file, in the order of the index. */
export const ITEM_KINDS = ['component', 'directive', 'pipe', 'service'] as const;

const KIND_TITLES = { component: 'Components', directive: 'Directives', pipe: 'Pipes', service: 'Services' } as const;

/** Entry points for tests or for the library itself. An app does not import from them. */
const INTERNAL_PATH = /\/(testing|private|internal)(\/|$)/;

export function readLibrary(options: ReadOptions): Library {
  const { include, exclude, ...source } = options;
  const model = collectLibrary(source);
  const apis = model.items.filter((api) => isUsable(api, model)).sort(compareItems);
  if (apis.length === 0) throw new Error(`${model.name} has no exported components, directives, pipes or services. Is it a built Angular package?`);
  const slugs = makeSlugs(apis, model.name);
  const items = filterItems(apis.map((api, index) => ({ slug: slugs[index] as string, api })), { include, exclude });
  if (items.length === 0) throw new Error('--include and --exclude leave no items.');
  return {
    name: model.name,
    version: model.version ?? '0.0.0',
    description: model.description ?? '',
    license: readLicense(model),
    items,
    model,
  };
}

/** The `license` of the package.json that mcpify read. */
function readLicense(model: LibraryModel): string | undefined {
  const file = model.sources.find((report) => report.source === 'package')?.locations.find((location) => location.endsWith('package.json'));
  const license = file ? (JSON.parse(readFileSync(file, 'utf8')) as { license?: unknown }).license : undefined;
  return typeof license === 'string' ? license : undefined;
}

function isUsable(api: ApiItem, model: LibraryModel): boolean {
  if (!(ITEM_KINDS as readonly string[]).includes(api.kind) || api.abstract) return false;
  return !INTERNAL_PATH.test(api.importPath ?? model.name);
}

function compareItems(a: ApiItem, b: ApiItem): number {
  const kindOf = (api: ApiItem) => (ITEM_KINDS as readonly string[]).indexOf(api.kind);
  return kindOf(a) - kindOf(b) || (a.name < b.name ? -1 : 1);
}

/** The items in groups, one per kind. A kind without items has no group. */
export function listByKind(library: Library): Array<{ title: string; items: LibraryItem[] }> {
  return ITEM_KINDS.map((kind) => ({ title: KIND_TITLES[kind], items: library.items.filter((item) => item.api.kind === kind) })).filter(({ items }) => items.length > 0);
}
