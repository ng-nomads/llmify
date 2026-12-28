# Contribute to the "Quick start" page

The page asks some questions. Then it shows the commands for the answers, in order.
All questions, agents and commands are in JSON files in `data/`. To change the page, you change these files. You do not change JavaScript.

| File | What it holds |
| --- | --- |
| `data/agents.json` | One entry for each AI agent |
| `data/questions.json` | The questions, in order |
| `data/paths.json` | The commands for each result path |
| `data/*.schema.json` | The rules of each file. Your editor uses them for autocomplete and errors. |
| `engine/` | The small JavaScript engine that reads the files. Change it only for a new kind of rule. |

## Templates

A text can contain names in braces. The engine puts in the value.

- An answer: `{pkg}`, `{repo}`, `{url}`, `{rules}`.
- A derived value (see `engine/derived.js`): `{dist}`, `{name}`, `{clone}`, `{pluginDist}`, `{agentNames}`, `{memoryFiles}`, `{runByName}`, `{agentsSubset}`, `{llmsAddress}`.
- A constant from `vars` in `paths.json`: `{llmify}`.
- The agent notes for one slot: `{notes.memoryLine}`, `{notes.projectSkills}`.
- As a shell word (quotes when necessary): `{dist|quote}`.

## Conditions

A `when` object shows a step, a path or a block only when the answers match. All keys must match.

- `{"role": "library"}`: the answer is this value.
- `{"ship": ["own", "repo"]}`: the answer is one of these values.
- `{"url": true}`: the answer is filled. `false`: the answer is empty.
- `{"any": [{...}, {...}]}`: one of the conditions matches.
- `{"not": {...}}`: the condition does not match.

## Add an agent

1. Open `data/agents.json`.
2. Copy an entry and change these values:
   - `id`: a short id. llmify uses the same id in `--agents`.
   - `name`: the display name.
   - `memoryFile`: the memory file that the agent reads, for example `AGENTS.md`.
   - `skillsFolder`: the project skills folder that the agent reads, for example `.agents/skills`.
   - `runByName`: how to run a skill by name, for a skills folder (`skill`) and for a plugin (`plugin`).
   - `install`: the install commands and the update note, for a plugin in `node_modules` and for a plugin on GitHub. Use `{source}` and `{name}`.
   - `notes` (optional): an extra sentence for a slot, for example `projectSkills`.
3. Run the test (see below).

The page then shows the agent as a choice. It adds the install commands, the skills folder, the memory file and the run-by-name text.
If the llmify CLI does not know the agent, the test fails at `--agents`. Then add the agent to the CLI first.

## Add a question

1. Open `data/questions.json`.
2. Add a step in the correct position. Give an `id`, a `kind` (`choice`, `agents` or `fields`), a `question` and a `summary`.
3. Add a `when` condition if the step is only for some answers.
4. For a text box, give a `key`, a `label` and a default `value`. To check the value, give a `check` (`package`, `repo`, `folder` or `url`) and an `error` text. For an optional box, give an `example`, so that the test also tries a filled value.
5. Use the answer in `paths.json` as `{key}`, or in a `when` condition.

## Add a path

1. Open `data/paths.json`.
2. Add an entry under `paths` with a `when` condition. The first path that matches the answers gives the result.
3. Add `groups`. Each group has a `heading`, an optional `intro` and `blocks`.
4. A block has a `title` and a `note`, a `code`, or a `command`:
   - `code`: a text, or a list of lines.
   - `command`: a list of words. A long command goes on more lines. A word is a template, `{"quote": "..."}`, `{"flag": "--name", "value": "{answer}"}` (left out when the value is empty) or `{"use": "extraFlags"}`.
5. To add the install commands of the chosen agents, use `{"insert": "agentInstall", "source": "...", "sourceKind": "node_modules"}`.
   To add a shared block from `blocks`, use `{"insert": "memoryLine", "run": "plugin"}`.

## Change the "What next" list

The result screen ends with a "What next" list. It comes from `next` in `data/paths.json`.

- An item has a `title` and a `text`, and an optional `href` and `link` (the link text).
- Add a `when` condition to show an item only for some answers.
- Templates such as `{pkg}` work in each text.
- Each path must show 3 or more items. The test checks this.

## Test

```sh
npm install
npm test
```

The test `test/landing/flow-paths.test.ts`:

- checks each data file against its schema,
- checks that each template name is known,
- walks every path through the questions, for every set of agents,
- builds the CLI and runs each llmify command of each result against a fixture library.

To see the page, serve the `landing/` folder, then open `/start/`:

```sh
python3 -m http.server --directory landing 8000
```
