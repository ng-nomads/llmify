/** The library types that some type texts name, and the types that those types name. */
import type { ApiItem, LibraryModel } from '@ng-nomads/mcpify';
import { shorten } from './markdown.js';

/** The name in the declaration. A bundler writes `Size$1` when two types have the name `Size`, and exports one as `Size`. */
const readDeclaredName = (api: ApiItem): string => /(?:type|interface|enum)\s+([\w$]+)/.exec(api.signature ?? '')?.[1] ?? api.name;

/** Replaces the names of the bundler (`Size$1`) by the public names. */
export function usePublicNames(model: LibraryModel, text: string): string {
  const names = new Map(model.items.filter((api) => api.kind === 'type').map((api) => [readDeclaredName(api), api.name]));
  return text.replace(/[A-Za-z_][\w$]*\$\d+/g, (name) => names.get(name) ?? name);
}

const namesIn = (text: string | undefined): string[] => text?.match(/[A-Za-z_$][\w$]*/g) ?? [];

/** A type with hundreds of values (icon names) would fill the context of the agent. */
const MAX_TYPE = 1500;

/** Returns the declarations, in the order of first use. When two entry points have a type with the same name, the type of `importPath` wins. */
export function findTypes(model: LibraryModel, typeTexts: Array<string | undefined>, importPath?: string): string[] {
  const types = model.items.filter((api) => api.kind === 'type' && api.signature);
  const ownLast = [...types.filter((api) => api.importPath !== importPath), ...types.filter((api) => api.importPath === importPath)];
  const declarations = new Map(ownLast.map((api) => [readDeclaredName(api), api.signature as string]));
  const found = new Map<string, string>();
  const visit = (text: string | undefined): void => {
    for (const name of namesIn(text)) {
      const declaration = declarations.get(name);
      if (!declaration || found.has(name)) continue;
      found.set(name, declaration);
      visit(declaration);
    }
  };
  typeTexts.forEach(visit);
  return [...found].map(([name, text]) => (text.length > MAX_TYPE ? `${shorten(text, MAX_TYPE)}\n// ${name} is shortened. The full type is in the package.` : text));
}
