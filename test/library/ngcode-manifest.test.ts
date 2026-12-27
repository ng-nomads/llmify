/**
 * Criterion 22: with an ngcode manifest under `--docs`, the pages and the skill
 * files show the states and the template slots. llmify gets the data through
 * mcpify (`collectLibrary`), with no new option.
 */
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { describeItem } from '../../src/library/describe-item.js';
import { readLibrary, type Library } from '../../src/library/read-library.js';
import { makeSkillFiles } from '../../src/skill/make-skill-files.js';
import { library, root } from '../support/consumer-library.js';

const NGCODE_DOCS = fileURLToPath(new URL('../fixtures/ngcode-docs/storybook-static', import.meta.url));
const withManifest = readLibrary({ packageName: '@acme/ui', root, docsDirs: [NGCODE_DOCS] });

/** mcpify 1.2 and later reads the manifest. An older installed mcpify gives no ngcode source. */
const readsManifest = withManifest.model.sources.some((report) => (report.source as string) === 'ngcode');

const findItem = (from: Library, name: string) => from.items.find(({ api }) => api.name === name)!;

describe('the ngcode fields in a page', () => {
  test('template slots, signals and the SCSS of a state show when mcpify gives them', () => {
    const card = findItem(library, 'CardComponent');
    const templateSlots = [{ property: 'footer', locator: "'footer'", locatorKind: 'ref', contextType: 'CardFooterContext', context: [{ name: '$implicit', type: 'string' }], description: 'The footer.' }];
    const signals = [{ name: 'expanded', type: 'boolean', writable: true }];
    const example = { id: 'card--x', title: 'Card / With footer', itemName: 'CardComponent', html: '<acme-card></acme-card>', scss: ':host { display: block; }', source: 'ngcode' };
    const model = { ...library.model, examples: [example] } as unknown as Library['model'];
    const page = describeItem({ ...library, model }, { slug: card.slug, api: { ...card.api, templateSlots, signals } as typeof card.api });
    expect(page).toContain('## Template slots (ng-template)\n\n- `<ng-template #footer let-value>` with context `CardFooterContext { $implicit: string }`: The footer.');
    expect(page).toContain('## Public signals\n\n- `expanded: boolean` (writable)');
    expect(page).toContain('```scss\n:host { display: block; }\n```');
  });

  test('an item without them has no new sections', () => {
    const page = describeItem(library, findItem(library, 'CardComponent'));
    expect(page).not.toContain('Template slots');
    expect(page).not.toContain('Public signals');
  });
});

describe.skipIf(!readsManifest)('a library with an ngcode manifest (needs mcpify 1.2 or later)', () => {
  const skill = makeSkillFiles(withManifest);
  const reference = (slug: string) => skill.get(`acme-ui/references/${slug}.md`) ?? '';

  test('the skill reference of the card has its state and its template slot', () => {
    const card = reference(findItem(withManifest, 'CardComponent').slug);
    expect(card).toContain('Components/Card / With footer');
    expect(card).toContain('<ng-template #footer let-value let-close="close">');
    expect(card).toContain('## Public signals');
  });

  test('the button reference has the ready state with its code, not the computed one', () => {
    const button = reference(findItem(withManifest, 'ButtonComponent').slug);
    expect(button).toContain('Components/Button / Primary');
    expect(button).toContain('```scss\n.host { display: block; }\n```');
    expect(button).not.toContain('Dynamic');
  });
});
