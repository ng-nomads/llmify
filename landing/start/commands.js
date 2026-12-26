/**
 * The commands for each path of the flow. Pure functions: the page and the test use the same code.
 * A result is a list of groups { heading, intro?, blocks }. A block is { title, label?, code?, note? };
 * the label is the head of the code box (default: Terminal). The flags are the flags of llmify 1.2.
 */
import { AGENTS, installBlocks, useBlock } from './install.js';

export { AGENTS, installBlocks };
const LLMIFY = 'npx @ng-nomads/llmify';

/** `@acme/ui` -> `acme-ui`: the default skill name of llmify (package names are lower case). */
export const toSkillName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** A shell word: plain when safe, else in single quotes. */
export function quote(value) {
  if (/^[A-Za-z0-9@%+=:,./_-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** A flag and its value. A value that starts with "-" is joined with "=", so it is not read as a flag. */
const flag = (name, value) => (value.startsWith('-') ? [`${name}=${quote(value)}`] : [name, quote(value)]);

/** One command; a long one goes on more lines, one flag per line. */
function command(words) {
  const parts = [];
  for (const word of words) {
    if (word.startsWith('--') || parts.length === 0) parts.push(word);
    else parts[parts.length - 1] += ` ${word}`;
  }
  const line = parts.join(' ');
  return line.length <= 80 ? line : parts.join(' \\\n  ');
}

/** `dist/ui/` -> `dist/ui`. A leading slash stays. */
const trimFolder = (folder) => folder.replace(/(.)\/+$/, '$1');

/** `dist/ui` and `@acme/ui-ai` -> `dist/ui-ai`: the plugin package sits next to the library. */
function siblingFolder(dist, packageName) {
  const parts = trimFolder(dist).split('/');
  parts[parts.length - 1] = packageName.split('/').pop();
  return parts.join('/');
}

const pluginFolder = (packageName) => `./node_modules/${packageName}/plugin`;
const llmsAddress = (url) => `${url.replace(/\/?$/, '/')}llms.txt`;

function extraFlags(answers) {
  const all = answers.agents.length === Object.keys(AGENTS).length;
  return [
    ...(all ? [] : ['--agents', answers.agents.join(',')]),
    ...(answers.rules ? flag('--instructions', answers.rules) : []),
    ...(answers.useWhen ? flag('--use-when', answers.useWhen) : []),
  ];
}

const appTeamGroup = (answers, source, sourceKind, intro) => ({
  heading: 'What app teams run',
  intro,
  blocks: installBlocks(answers.agents, source, toSkillName(answers.pkg), sourceKind),
});

function llmsGroups(answers) {
  const dist = trimFolder(answers.dist);
  const where = answers.url ? `the folder served at ${answers.url}, so that ${llmsAddress(answers.url)} works` : 'the root of your docs site, so that /llms.txt works';
  return [{
    heading: 'Run these, in this order',
    blocks: [
      { title: 'Make the files after each build', code: command([LLMIFY, 'llms', '--dist', quote(dist), '--out', 'llms', ...(answers.url ? flag('--base-url', answers.url) : [])]) },
      { title: 'Check them', code: `${LLMIFY} check llms` },
      { title: 'Publish', note: `Copy the files in llms/ to ${where}. App teams then add one line to AGENTS.md: "For ${answers.pkg}, read ${answers.url ? llmsAddress(answers.url) : '<your site>/llms.txt'} first."` },
    ],
  }];
}

function repoGroups(answers) {
  const clone = `../${answers.repo.split('/')[1]}`;
  return [{
    heading: 'Run these, in this order',
    blocks: [
      { title: 'Create the repository', note: `Create an empty repository github.com/${answers.repo}, with no README, license or .gitignore. llmify does not create it.` },
      { title: 'Clone it next to the library', code: `git clone https://github.com/${answers.repo}.git ${clone}`, note: `Do this one time. Next time, run git -C ${clone} pull.` },
      { title: 'Make the plugin in the clone, after each build', code: command([LLMIFY, 'plugin', '--dist', quote(trimFolder(answers.dist)), '--out', clone, '--repo', answers.repo, ...extraFlags(answers)]), note: 'llmify never changes files that it did not make, such as .git.' },
      { title: 'Publish', code: `git -C ${clone} add -A\ngit -C ${clone} commit -m "feat: plugin for ${answers.pkg}"\ngit -C ${clone} push origin HEAD` },
    ],
  }, appTeamGroup(answers, answers.repo, 'github', 'The README in the repository has these commands.')];
}

function npmGroups(answers) {
  const dist = trimFolder(answers.dist);
  const own = answers.ship === 'own';
  const target = own ? siblingFolder(dist, answers.pluginPackage) : dist;
  const words = [LLMIFY, 'plugin', '--dist', quote(dist), '--out', quote(`${target}/plugin`), ...(own ? ['--plugin-package', answers.pluginPackage] : []), ...extraFlags(answers)];
  return [{
    heading: 'Run these, in this order',
    blocks: [
      { title: 'Make the plugin after each build', code: command(words), note: own ? `llmify also writes ${target}/package.json, with a peer dependency on ${answers.pkg}.` : `If the package.json of the library source (the build copies it to ${dist}) has a "files" list, add "plugin" to it.` },
      { title: 'Publish', code: `cd ${quote(target)} && npm publish`, note: own ? 'Publish it with each minor release of the library.' : 'The plugin is now in each copy of the library.' },
    ],
  }, appTeamGroup(answers, pluginFolder(own ? answers.pluginPackage : answers.pkg), 'node_modules', own ? `npm install --save-dev ${answers.pluginPackage}, then the commands below. The README in the plugin folder has them too.` : 'The README in the plugin folder has these commands.')];
}

export function libraryResult(answers) {
  if (answers.ship === 'llms') return llmsGroups(answers);
  if (answers.ship === 'repo') return repoGroups(answers);
  return npmGroups(answers);
}

export function appResult(answers) {
  const name = toSkillName(answers.pkg);
  if (answers.has === 'none') {
    const lines = [];
    if (answers.agents.includes('claude')) lines.push(`${LLMIFY} skill --package ${answers.pkg} --out .claude/skills`);
    if (answers.agents.some((agent) => agent !== 'claude')) lines.push(`${LLMIFY} skill --package ${answers.pkg} --out .agents/skills`);
    return [{ heading: 'Run these, in this order', blocks: [
      { title: 'Make the skill in your app', code: lines.join('\n'), note: `llmify reads ${answers.pkg} from node_modules. Commit the skill. Run the command again after each update of ${answers.pkg}.${answers.agents.includes('vibe') ? ' Mistral Vibe reads project skills only in a folder that you trust.' : ''}` },
      useBlock(answers, name, 'skill'),
    ] }];
  }
  const github = answers.has === 'repo';
  const source = github ? answers.repo : pluginFolder(answers.has === 'own' ? answers.pluginPackage : answers.pkg);
  return [{ heading: 'Run these, in this order', blocks: [
    ...(answers.has === 'own' ? [{ title: 'Install the plugin package', code: `npm install --save-dev ${answers.pluginPackage}` }] : []),
    ...installBlocks(answers.agents, source, name, github ? 'github' : 'node_modules'),
    useBlock(answers, name, 'plugin'),
    { title: 'Another plugin name?', note: `These commands use the name ${name}. If the README of the library team gives another name, use that one.` },
  ] }];
}
