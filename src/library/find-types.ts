/** The library types that some type texts name, and the types that those types name. */
import type { LibraryModel } from '@ng-nomads/mcpify';
import { shorten } from './markdown.js';

const namesIn = (text: string | undefined): string[] => text?.match(/[A-Za-z_$][\w$]*/g) ?? [];

/** A type with hundreds of values (icon names) would fill the context of the agent. */
const MAX_TYPE = 1500;

/** Returns the declarations, in the order of first use. */
export function findTypes(model: LibraryModel, typeTexts: Array<string | undefined>): string[] {
  const declarations = new Map(model.items.filter((api) => api.kind === 'type' && api.signature).map((api) => [api.name, api.signature as string]));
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
