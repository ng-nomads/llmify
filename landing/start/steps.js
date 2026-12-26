/**
 * The questions of the flow, in order. A step shows only when `when(answers)` is true.
 * Kinds: `choice` (one option, goes on at once), `agents` (one or more), `fields` (text boxes).
 * A field check gets (value, answers) and gives true or an error text.
 */
const PACKAGE = /^(@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const packageCheck = (example) => (value) => PACKAGE.test(value) || `Use an npm package name, for example ${example}.`;
/** A text box for an npm package name. */
const packageField = (key, label, value, example) => ({ key, label, value, check: packageCheck(example) });
const isLibrary = (a) => a.role === 'library';
const isApp = (a) => a.role === 'app';

export const STEPS = [
  {
    id: 'role', kind: 'choice', question: 'What do you build?',
    options: [
      { value: 'library', label: 'A library', hint: 'An Angular library. You want the AI agents of app teams to use it correctly.' },
      { value: 'app', label: 'An application', hint: 'An app that uses a library. You want your AI agent to use that library correctly.' },
    ],
    summary: (a) => (isLibrary(a) ? 'A library' : 'An application'),
  },
  {
    id: 'libraryNames', kind: 'fields', when: isLibrary, question: 'Which library?',
    fields: [
      packageField('pkg', 'Package name', '@acme/ui', '@acme/ui'),
      { key: 'dist', label: 'Folder of the built library (with its package.json)', value: 'dist/ui', check: (v) => /^[^\s]+$/.test(v) || 'Use a folder path without spaces, for example dist/ui.' },
    ],
    summary: (a) => a.pkg,
  },
  {
    id: 'ship', kind: 'choice', when: isLibrary, question: 'How do app teams get it?',
    options: [
      { value: 'package', label: 'Inside the library package', hint: 'Recommended. Every copy of the library has the plugin. No extra repository.' },
      { value: 'own', label: 'In its own npm package', hint: 'For example @acme/ui-ai. Normal users of the library do not download it.' },
      { value: 'repo', label: 'In a GitHub repository', hint: 'Users install the plugin without the library.' },
      { value: 'llms', label: 'Only llms.txt files on my docs site', hint: 'No plugin. Agents read the files from your site.' },
    ],
    summary: (a) => ({ package: 'Inside the package', own: 'Own npm package', repo: 'GitHub repository', llms: 'llms.txt on the docs site' })[a.ship],
  },
  {
    id: 'pluginPackage', kind: 'fields', when: (a) => (isLibrary(a) && a.ship === 'own') || (isApp(a) && a.has === 'own'),
    question: 'Which plugin package?',
    fields: [{ key: 'pluginPackage', label: 'Package name of the plugin', value: (a) => `${a.pkg}-ai`, check: (v, a) => (v === a.pkg ? 'Use another name than the library.' : packageCheck('@acme/ui-ai')(v)) }],
    summary: (a) => a.pluginPackage,
  },
  {
    id: 'repo', kind: 'fields', when: (a) => (isLibrary(a) && a.ship === 'repo') || (isApp(a) && a.has === 'repo'),
    question: 'Which repository?',
    fields: [{ key: 'repo', label: 'GitHub repository (owner/name)', value: 'acme/ui-plugin', check: (v) => REPO.test(v) || 'Use owner/name, for example acme/ui-plugin.' }],
    summary: (a) => a.repo,
  },
  {
    id: 'url', kind: 'fields', when: (a) => isLibrary(a) && a.ship === 'llms', question: 'Where is your docs site?',
    fields: [{ key: 'url', label: 'Address of the docs site (you can leave it empty)', value: '', optional: true, check: (v) => !v || /^https?:\/\/\S+$/.test(v) || 'Use a full address, for example https://ui.acme.dev/.' }],
    summary: (a) => a.url || 'No address',
  },
  {
    id: 'appNames', kind: 'fields', when: isApp, question: 'Which library does your app use?',
    fields: [packageField('pkg', 'Package name', '@acme/ui', '@acme/ui')],
    summary: (a) => a.pkg,
  },
  {
    id: 'has', kind: 'choice', when: isApp, question: 'Does the library ship an AI plugin?',
    help: (a) => `To find out, look in its README, or run: ls node_modules/${a.pkg}/plugin`,
    options: [
      { value: 'inside', label: 'Yes, inside the package', hint: (a) => `The folder node_modules/${a.pkg}/plugin is there.` },
      { value: 'own', label: 'Yes, as its own package', hint: 'Its README names a second package, for example @acme/ui-ai.' },
      { value: 'repo', label: 'Yes, on GitHub', hint: 'Its README names a plugin repository.' },
      { value: 'none', label: 'No, or I do not know', hint: 'llmify makes the skill from the package in node_modules.' },
    ],
    summary: (a) => ({ inside: 'Plugin in the package', own: 'Own plugin package', repo: 'Plugin on GitHub', none: 'No plugin' })[a.has],
  },
  {
    id: 'agents', kind: 'agents', when: (a) => !(isLibrary(a) && a.ship === 'llms'),
    question: (a) => (isLibrary(a) ? 'Which agents do the app teams use?' : 'Which agents do you use?'),
    summary: (a) => a.agentNames,
  },
  {
    id: 'extras', kind: 'fields', when: (a) => isLibrary(a) && a.ship !== 'llms', question: 'Anything to add? (you can skip this)',
    fields: [
      { key: 'rules', label: 'Markdown file with your rules, for example docs/ai-rules.md', value: '', optional: true, check: () => true },
      { key: 'useWhen', label: 'Other names of the library, so that agents pick the skill', value: '', optional: true, placeholder: 'Also for the Acme design system (ADS).', check: () => true },
    ],
    summary: (a) => [a.rules && 'Rules', a.useWhen && 'Other names'].filter(Boolean).join(', ') || 'Nothing',
  },
];
