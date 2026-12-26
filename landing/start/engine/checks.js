/** The checks of text boxes. A field names a rule in "check" and gives the error text in "error". */

/** The named rules. An empty value passes: the required check comes first. */
export const RULES = {
  package: /^(@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/,
  repo: /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/,
  folder: /^[^\s]+$/,
  url: /^https?:\/\/\S+$/,
};

/**
 * Checks the value of one field. Gives true, or the error text.
 * Order: required (`requiredError`), then "notEqual" (must differ from another answer), then the rule.
 */
export function checkValue(field, value, answers, requiredError) {
  if (!value) return field.optional ? true : requiredError;
  if (field.notEqual && value === answers[field.notEqual.key]) return field.notEqual.error;
  if (!field.check) return true;
  return RULES[field.check].test(value) || field.error;
}
