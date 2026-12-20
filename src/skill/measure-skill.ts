/** How much of the context of an agent a skill uses, at each of its three steps. */
import { countTokens } from '../library/markdown.js';
import type { FileMap } from '../output/write-files.js';

export interface SkillCost {
  /** In the context of every session: the name and the description. */
  always: number;
  /** When the agent uses the skill: SKILL.md. */
  onUse: number;
  /** For each item that the agent opens. */
  averageItem: number;
  largestItem: number;
  /** All files together: what the agent would load without the steps. */
  everything: number;
}

export function measureSkill(files: FileMap): SkillCost {
  const textsOf = (part: RegExp) => [...files].filter(([file]) => part.test(file)).map(([, text]) => text);
  const skill = textsOf(/(^|\/)SKILL\.md$/).join('');
  const items = textsOf(/\/references\//).map(countTokens);
  const total = items.reduce((sum, tokens) => sum + tokens, 0);
  return {
    always: countTokens(/^name: .*\ndescription: .*$/m.exec(skill)?.[0] ?? ''),
    onUse: countTokens(skill),
    averageItem: Math.round(total / Math.max(1, items.length)),
    largestItem: Math.max(0, ...items),
    everything: countTokens(skill) + total,
  };
}

export function formatCost(cost: SkillCost): string {
  return [
    'Context of the agent (about, in tokens):',
    `  always          ${cost.always}  (name and description)`,
    `  skill in use    ${cost.onUse}  (SKILL.md)`,
    `  per item        ${cost.averageItem}  (average; the largest is ${cost.largestItem})`,
    `  all files       ${cost.everything}  (never loaded together)`,
  ].join('\n');
}
