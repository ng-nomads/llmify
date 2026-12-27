# @ng-nomads/llmify

Make AI-ready docs from any Angular library (`llms.txt` files, an agent skill and a plugin for Claude Code, Codex and Mistral Vibe), for library authors and for app teams.

Site: [llmify.ngnomads.dev](https://llmify.ngnomads.dev/)

## Quick start

You need Node 20 or later and a built Angular package (Angular 12 or later).

```sh
npx @ng-nomads/llmify skill --package @acme/ui --out .claude/skills   # an agent skill for Claude Code
npx @ng-nomads/llmify llms --dist dist/ui                                # llms.txt files for a library that you build
npx @ng-nomads/llmify check llms                                         # check the result
```

You get an agent skill or `llms.txt` files that list the real selectors, inputs, outputs and import paths. You write nothing by hand. For Codex and Vibe, use `--out .agents/skills`.

## Contents

- [Skill or MCP server?](#skill-or-mcp-server)
- [Who does what: three short stories](#who-does-what-three-short-stories)
- [Output structure](#output-structure): `llms`, `skill` and `plugin`
- [Optional: install with the skills CLI](#optional-install-with-the-skills-cli)
- [For app teams: three ways to get the skill](#for-app-teams-three-ways-to-get-the-skill)
- [Use the skill: by name, or the agent picks it](#use-the-skill-by-name-or-the-agent-picks-it)
- [Old and new versions of the library](#old-and-new-versions-of-the-library)
- [Leave out components](#leave-out-components)
- [One skill per library, not one per component](#one-skill-per-library-not-one-per-component)
- [Add your own instructions](#add-your-own-instructions)
- [Check](#check)
- [Options (CLI reference)](#options-cli-reference)
- [Contribute](#contribute): add an agent to the flow page

An AI assistant that does not know your library guesses selectors, input names and import paths. llmify reads the **built package** and writes what the assistant needs to know. You write nothing by hand.

| Command | What you get | For |
| --- | --- | --- |
| `llmify llms` | `llms.txt`, `llms-full.txt` and one Markdown page per exported item | Your docs site or your npm package |
| `llmify skill` | One [agent skill](https://agentskills.io) with a reference file per item | A project or a team |
| `llmify plugin` | The skill with the manifests, to ship in your npm package | All users of your library |
| `llmify check` | The problems of an `llms.txt` folder or a live site | CI |

## Skill or MCP server?

llmify gives the agent a skill: Markdown files that it reads, and that the library team can ship with its rules. [mcpify](https://mcpify.ngnomads.dev/) gives the agent an MCP server: tools with a fixed schema, and answers from the version in `node_modules`. Both make the agent use the real API. Most teams choose one, and you can use both. See [llmify or mcpify?](https://llmify.ngnomads.dev/#choose-tool) for a side-by-side table, and [Quick start page](https://llmify.ngnomads.dev/start/) for the commands for your case.

## Who does what: three short stories

**1. The library owner.** A team builds the Angular library `@acme/ui`. They add one line to their release script:

```sh
npx @ng-nomads/llmify plugin --dist dist/ui --out dist/ui/plugin --instructions docs/ai-rules.md
cd dist/ui && npm publish
```

Now every copy of `@acme/ui` carries a plugin in `node_modules/@acme/ui/plugin`. They write no docs by hand. Their rules file, for example "one filled button per screen", travels with it.

**2. The app team, when the library ships the plugin.** An app developer builds an app with `@acme/ui`. They run `npm install` as always, then turn the plugin on one time:

```sh
claude plugin marketplace add ./node_modules/@acme/ui/plugin
claude plugin install acme-ui@acme-ui
```

When they ask their agent for "a form with a save button", it reads the skill and uses `<acme-button>` with the real inputs. It does not invent `<acme-btn color="primary">`. After each update of `@acme/ui`, they get the new skill with the package.

**3. The app team, when the library ships nothing.** Now imagine that the team of `@acme/ui` never heard of llmify, so the package has no plugin. The app developer only needs the package name. In the app:

```sh
npx @ng-nomads/llmify skill --package @acme/ui --out .claude/skills    # Claude Code
npx @ng-nomads/llmify skill --package @acme/ui --out .agents/skills    # Codex, Vibe and others
```

llmify reads the package from `node_modules` and writes the skill into the project. The developer commits it, so the whole team gets it, and runs the command again after each update of `@acme/ui`. The skill is the same as in story 2, but without the rules of the library team.

| You are | You have | Run | Your agent gets |
| --- | --- | --- | --- |
| Library owner | The source of the library | `llmify plugin --dist dist/ui --out dist/ui/plugin` | (you ship it) |
| App team | A library that ships a plugin, in the package or on its own | `claude plugin marketplace add ./node_modules/<package>/plugin` (see [three ways](#for-app-teams-three-ways-to-get-the-skill)) | The skill of the library team, with their rules |
| App team | Only the package name | `llmify skill --package <package> --out .claude/skills` | The same skill, without the rules of the library team |

## Output structure

### `llmify llms`

```text
llms/
├── llms.txt                 the index: one link per item (https://llmstxt.org format)
├── llms-full.txt            every page in one file
└── components/
    ├── acme-button.md       import, selector, inputs, outputs, slots, types, example
    └── acme-card.md
```

#### File names and folders

The folder is the path that you import from, and the file name is the selector:

| Import | Selector | File in `components/` |
| --- | --- | --- |
| `ButtonComponent` from `@acme/ui` | `acme-button` | `acme-button.md` |
| `CardComponent` from `@acme/ui/dashboard` | `acme-card` | `dashboard/acme-card.md` |
| `CardComponent` from `@acme/ui/shop` | `acme-card` | `shop/acme-card.md` |
| `TooltipDirective` from `@acme/ui` | `[acmeTooltip]` | `tooltip.md` (the class name, because it is not an element) |

So two components with the same name stay apart. When two items of one import path have the same selector, the second file also has the class name, for example `acme-button--new-button.md`, and each file names the other item.

The folders of your source code are not used. The skill has the same folders in `references/`.

Use `--base-url https://ui.acme.dev/` when the files have a fixed address. To publish the files with your package, write them into it before `npm publish`: `--out dist/ui/llms`.

### `llmify skill`

```text
skills/
└── acme-ui/
    ├── SKILL.md             when to use it, the rules, the list of items
    └── references/
        ├── acme-button.md
        └── acme-card.md
```

To use the skill in a project, write it into the folder that your agent reads:

```sh
npx @ng-nomads/llmify skill --package @acme/ui --out .claude/skills    # Claude Code
npx @ng-nomads/llmify skill --package @acme/ui --out .agents/skills    # Codex, Vibe and others
```

See [One skill per library](#one-skill-per-library-not-one-per-component) for the reason.

### `llmify plugin`

```text
plugin/
├── .claude-plugin/          plugin.json and marketplace.json for Claude Code
├── plugin.json              the portable manifest (Agent Plugins 1.0): Codex, Mistral Vibe and new agents
├── .codex-plugin/           plugin.json for Codex versions before the portable manifest
├── .agents/plugins/         marketplace.json for Codex
├── skills/acme-ui/          the skill, the same for all agents
└── README.md                how to install it
```

#### Choose the agents

By default the plugin works in all three agents. Give `--agents` to write only the folders of some agents:

```sh
npx @ng-nomads/llmify plugin --dist dist/ui --out dist/ui/plugin --agents claude          # .claude-plugin only
npx @ng-nomads/llmify plugin --dist dist/ui --out dist/ui/plugin --agents claude,vibe     # .claude-plugin and plugin.json
```

Ready for new agents: the skill follows the [Agent Skills](https://agentskills.io/specification) standard, and `plugin.json` follows [Agent Plugins](https://agent-plugins.org). An agent that reads these standards can use the plugin without a change to llmify.

| Agent | Folders and files |
| --- | --- |
| `claude` | `.claude-plugin/` |
| `codex` | `plugin.json`, `.codex-plugin/`, `.agents/plugins/` |
| `vibe` | `plugin.json` |

`skills/` and `README.md` are always there. The README shows only the install commands of the chosen agents. A next run with fewer agents removes the folders of the others.

#### In your npm package (recommended)

You need no extra repository. Write the plugin into the built package, then publish the package as usual:

```sh
npx @ng-nomads/llmify plugin --dist dist/ui --out dist/ui/plugin
cd dist/ui && npm publish
```

Your users have the package already, so they install the plugin from `node_modules`:

```sh
claude plugin marketplace add ./node_modules/@acme/ui/plugin
claude plugin install acme-ui@acme-ui

codex plugin marketplace add ./node_modules/@acme/ui/plugin
codex plugin add acme-ui@acme-ui

# Mistral Vibe 3: no install command, copy the folder
rm -rf .vibe/plugins/acme-ui
mkdir -p .vibe/plugins
cp -R ./node_modules/@acme/ui/plugin .vibe/plugins/acme-ui
```

Use the folder name `plugin`: the generated README names it. If the package has a `files` list, add `plugin` to it.

#### In a GitHub repository

With a repository, users can install the plugin without the library. llmify does not create the repository. `--repo` only puts its name into the install commands of the README:

```sh
npx @ng-nomads/llmify plugin --dist dist/ui --repo acme/ui-plugin
```

Push the content of `plugin/` to that repository. The users then run `claude plugin marketplace add acme/ui-plugin`.

#### In its own npm package

Some teams keep AI files out of the library, so that its normal users do not download them. Then ship the plugin in a second package, for example `@acme/ui-ai`. `--plugin-package` puts its name into the install commands of the README and writes its `package.json`:

```sh
npx @ng-nomads/llmify plugin --dist dist/ui --out dist/ui-ai/plugin --plugin-package @acme/ui-ai
```

llmify also writes `dist/ui-ai/package.json`. It has the version of the library, `"files": ["plugin"]` and a peer dependency on the library, for example `"@acme/ui": "1.2.x"`. Run `npm publish` in `dist/ui-ai`. App teams install it as a dev dependency: `npm install --save-dev @acme/ui-ai`.

Publish the plugin package with each minor release of the library. When an app has `@acme/ui` 1.2 and `@acme/ui-ai` 1.3, npm stops with a peer dependency error, so the agent never reads the docs of another version.

## Optional: install with the skills CLI

The [skills CLI](https://github.com/vercel-labs/skills) (`npx skills`, from Vercel) installs a skill into the folder of an agent. You can let your users get your skill with it. You do not need this for the other ways in this document. Without `--well-known`, llmify writes the same files as before.

There are two ways. You can use one or both.

| Way | You do | Your users run |
| --- | --- | --- |
| GitHub repository | Commit the plugin folder, with its `skills/<name>/SKILL.md` | `npx skills add <owner/repo>` |
| Your docs site | Publish the `--well-known` files on the site | `npx skills add docs.acme.dev` |

### From a GitHub repository

Commit the folder that `llmify plugin` writes. No new option is necessary.

```sh
npx skills add acme/ui-plugin
```

The CLI searches the repository for `SKILL.md`. If the repository has other skills, the CLI can fail to find yours. Then give the folder too: `npx skills add acme/ui/plugin`.

[skills.sh](https://skills.sh/) lists public GitHub skills after users install them with the CLI.

### From your docs site

Add `--well-known <dir>` to `llmify skill` or `llmify plugin`. `<dir>` is the folder that your docs site publishes.

```sh
npx @ng-nomads/llmify skill --dist dist/ui --out dist/ui-skill --well-known docs-site
```

llmify writes these files:

```text
docs-site/
└── .well-known/
    └── agent-skills/
        ├── index.json        the name, description, address and SHA-256 digest of the skill
        ├── acme-ui.tar.gz    SKILL.md at the root, and the references/ folder
        └── .llmify.json      the list of files that llmify made
```

The files follow the Agent Skills discovery format 0.2.0. The same library always gives the same bytes with the same Node version. Make the files again after each build, then publish the site. Use one folder for one library: a second library replaces the first one.

After the publish, your users run:

```sh
npx skills add docs.acme.dev
```

If the site is below a path, give the full address: `npx skills add https://acme.github.io/ui`.

**Make sure that your host publishes the `.well-known` folder.** Its name starts with a dot, so some tools leave it out. `actions/upload-pages-artifact` for GitHub Pages leaves out hidden files by default (version 4 and later). Version 5 and later has an input for them:

```yaml
- uses: actions/upload-pages-artifact@v5
  with:
    path: docs-site
    include-hidden-files: true
```

After the publish, open `https://docs.acme.dev/.well-known/agent-skills/index.json` to check.

## For app teams: three ways to get the skill

You use `@acme/ui` and want your AI agent to use it correctly. Check what the library team published, then follow the first option that fits.

**1. The plugin is inside the library.** Look for `node_modules/@acme/ui/plugin`. If it is there, turn it on:

```sh
claude plugin marketplace add ./node_modules/@acme/ui/plugin
claude plugin install acme-ui@acme-ui
```

For Codex and Mistral Vibe, see the README in that folder.

**2. The library team published it on its own.** Their docs tell you where. Use the one they have:

| They published | You do |
| --- | --- |
| A plugin package, for example `@acme/ui-ai` | `npm install --save-dev @acme/ui-ai`, then the commands of option 1 with `./node_modules/@acme/ui-ai/plugin` |
| A plugin on GitHub, for example `acme/ui-plugin` | `claude plugin marketplace add acme/ui-plugin`, then `claude plugin install acme-ui@acme-ui` |
| A skill folder | Copy it into `.claude/skills/` (Claude Code) or `.agents/skills/` (Codex, Vibe) of your app |
| An `llms.txt` file on their docs site | Add one line to `CLAUDE.md` or `AGENTS.md`: "For @acme/ui, read https://ui.acme.dev/llms.txt first." |

**3. They published nothing: make the skill yourself.** You need only the package name:

```sh
npx @ng-nomads/llmify skill --package @acme/ui --out .claude/skills    # Claude Code
npx @ng-nomads/llmify skill --package @acme/ui --out .agents/skills    # Codex, Vibe and others
```

Know what you get. llmify reads the built package, so:

- **Always right:** component names, selectors, imports, inputs, outputs, types and most defaults.
- **Only if the build kept them:** the descriptions. Some builds remove the code comments.
- **Often missing:** written examples. Stories and demo apps are not in the package. llmify then writes a simple example from the API and marks it "Made from the API".
- **Never there:** the rules of the library team, for example "one main button per screen".

So option 3 is good, but options 1 and 2 are better: there the library team adds its examples and rules. Commit the skill and run the command again after each update of `@acme/ui`.


## Use the skill: by name, or the agent picks it

There are two ways. The examples use the skill `acme-ui`.

### By name: always works

Start the prompt with the skill name. The agent then reads the skill before it does anything.

| Agent | Skill in a skills folder | Skill from the plugin |
| --- | --- | --- |
| Claude Code | `/acme-ui` | `/acme-ui:acme-ui` |
| Codex | `$acme-ui`, or pick it from `/skills` | `$acme-ui` |
| Mistral Vibe | `/acme-ui` | `/acme-ui:acme-ui` |

```text
/acme-ui migrate the aal-input in profile.component.html to the new input
```

### The agent picks it: no name needed

The agent reads the description of each skill and uses the skill when the task fits. llmify writes the description for this: it has the tasks (write, change, fix, review, migrate, replace deprecated parts, questions about the API), the selector prefix (`acme-*`) and the item names.

| Prompt | Does the agent pick `acme-ui`? |
| --- | --- |
| "Add an acme-button to the toolbar" | Yes: a selector of the library |
| "Migrate aal-input legacy to the new input" | Yes, if `aal-input` is in the library or in `--use-when` |
| "Why does the text field not show the error?" | Usually: the item name is in the description |
| "Which inputs does the card have?" | Usually: a question about the API |
| "Make the login page look better" | Maybe not: no word of the library. Use the name. |

The agent decides, so the second way is likely, not certain. To make it more certain:

1. **Give the other names of the library** with `--use-when`. For example the old prefix, the name of the design system or the name that people use for it:

   ```sh
   npx @ng-nomads/llmify plugin --package @acme/ui \
     --use-when "Also for the Acme design system (ADS) and the old aal-* components."
   ```

   llmify puts this text before the item names, so the length limit never cuts it.

2. **Add one line to `CLAUDE.md` or `AGENTS.md` of the app.** The agent reads this file in each session, so this is the most certain way:

   ```text
   For all UI work with @acme/ui, or with aal-* components, use the acme-ui skill.
   ```

   Do this for Codex too: from version 0.176, Codex does not show the skill descriptions to the model by default, so it picks skills by name.

## Old and new versions of the library

App teams do not all use the newest version of `@acme/ui`. The skill always comes from the version that the app has, so the agent reads the right docs. The library team keeps no old docs: npm keeps each old version, and the skill is in it.

| How the app gets the skill | Which version the agent reads |
| --- | --- |
| The plugin is in the library | The installed version. The plugin is made in the same release as the code. |
| A plugin package, for example `@acme/ui-ai` | The same version, because of the peer dependency. npm stops when the versions do not match. |
| The app team makes the skill | The installed version. The skill says which version it describes. Run `llmify skill` again after each update. |
| [mcpify](https://mcpify.ngnomads.dev/) | The installed version. It reads `node_modules` when it starts. Restart it after each update. |

**After an update of the library, update the plugin.** Claude Code keeps a copy of each plugin version and does not see the new files by itself:

```sh
claude plugin update acme-ui@acme-ui    # then restart Claude Code
```

For Codex, run the two install commands again. For Mistral Vibe, run the three copy commands again (they remove the old copy first). The plugin version is the library version, so `claude plugin update` finds the new one. If you give `--plugin-version`, change it with each release.

## Leave out components

```sh
npx @ng-nomads/llmify llms --dist dist/ui --exclude HostLogicComponent
npx @ng-nomads/llmify llms --dist dist/ui --exclude "*Dialog*,kind:service"
npx @ng-nomads/llmify llms --dist dist/ui --include "acme-button,acme-card"
```

`--exclude` and `--include` work with `llms`, `skill` and `plugin`. An item that is left out has no page and is in no list. A pattern can be:

| Pattern | Example |
| --- | --- |
| Class name | `ButtonComponent` |
| Selector or pipe name | `acme-button`, `[acmeTooltip]` |
| File name, without `.md` | `confirm-dialog` |
| Import path | `@acme/ui/charts` |
| Kind | `kind:component`, `kind:directive`, `kind:pipe`, `kind:service` |

`*` stands for any text. Put quotes around a pattern with `*` or `[`. Use a comma for more patterns, or repeat the option. `--exclude` wins over `--include`. A pattern that matches nothing is an error, so you see a typing error or a new name at once.

## One skill per library, not one per component

### An example

`@acme/ui` is built on Angular Material. It has 196 items, the same size as Angular Material 22. A developer asks the agent:

> Make a login form with an email field, a password field, a "Remember me" checkbox and a sign-in button.

The agent needs four components: the form field, the input, the checkbox and the button.

### How an agent reads skills

1. At the start of a session, the agent reads the name and the description of **every** installed skill. They stay in the context for each message of the session, also when the work has no relation to the skill.
2. When a task matches a description, the agent opens the `SKILL.md` of that skill.
3. A skill can link to more files. The agent opens a file only when it needs it.

### Two ways to make skills for `@acme/ui`

| | One skill per component | One skill per library (llmify) |
| --- | --- | --- |
| Skills to install | 196 | 1 |
| Always in the context, in every session | about 8,000 tokens (196 descriptions) | about 160 tokens (1 description) |
| A session with no UI work, for example a fix in a service | about 8,000 tokens | about 160 tokens |
| The login form | about 9,600 tokens: 196 descriptions and 4 skills | about 5,600 tokens: 1 description, `SKILL.md` and 4 component pages |
| The rules of the library, for example "one filled button per screen" | Copied into 196 skills, or lost | Written one time, in `SKILL.md` |
| Find the right component | The agent picks from 196 similar descriptions: button, icon button, FAB, button toggle | The agent reads one list with all items, side by side |
| Components that work together, for example form field and input | Each skill knows only its own component | `SKILL.md` shows them in one list |
| Update to a new release | 196 folders | 1 folder |

The numbers are estimates in tokens. llmify prints the numbers for your library.

The difference grows quickly:

- **More libraries.** An app with 5 libraries keeps about 40,000 tokens of descriptions in every session with one skill per component. With one skill per library it is about 800.
- **Long sessions.** The descriptions go with each message. Prompt caching makes the repeats cheaper, but they still use the context window, so there is less space for your code.
- **Long lists.** Some agents limit the length of the list of skills. With hundreds of skills, the agent can shorten or drop descriptions, and then it does not find the skill.

Do you need only some components? Use `--include` or `--exclude`. You still get one skill, with fewer pages.

### Three steps

The content loads in three steps. These are the numbers for Angular Material 22 (196 items), in tokens:

| Step | What loads | When | Tokens |
| --- | --- | --- | --- |
| 1 | The name and the description | Always | about 160 |
| 2 | `SKILL.md`: the rules and the list of items | The agent uses the library | about 4,100 |
| 3 | `references/<name>.md` | The agent needs that item | about 340 each |

One skill per item would keep about 8,000 tokens in every session, also when nobody uses the library. All files together have about 70,000 tokens, and no step loads them all.

llmify keeps it small for you:

- The description has at most 600 characters. The standard allows 1,024.
- `SKILL.md` stays below 5,000 tokens, the limit that the [standard](https://agentskills.io/specification) recommends. For a large library the summaries in the list get shorter, and then go away. Each item stays in the list.
- Selectors, inputs and examples are only in the reference files, not in the list.
- Methods of a component are there only when they have a JSDoc comment. Hooks of Angular (`ngOnInit`, `writeValue`) are never there.
- A very long type, for example a union of all icon names, is shortened.
- `SKILL.md` tells the agent to open only the files that it needs.

`llmify skill` and `llmify plugin` print the cost for your library:

```text
Context of the agent (about, in tokens):
  always          157  (name and description)
  skill in use    4145  (SKILL.md)
  per item        335  (average; the largest is 1039)
  all files       69890  (never loaded together)
```

The numbers are an estimate: 4 characters are one token. Your own instructions are part of `SKILL.md`, so keep them short: with long instructions it can go above the limit.

## Add your own instructions

The API does not say everything. Write the rest in a Markdown file: how to set up the theme, which form controls to use, what to avoid.

```sh
npx @ng-nomads/llmify skill --dist dist/ui --instructions docs/ai-instructions.md
```

The text goes into `SKILL.md` (and into `llms.txt` and `llms-full.txt`), before the list of items. The item pages do not change. llmify moves the headings of your file down one or two levels, because H1 and H2 belong to the generated file.

For example, `docs/ai-instructions.md`:

```md
# Rules for @acme/ui

- Use one filled `acme-button` per screen, for the main action.
- Put every form field in an `acme-card`. Do not nest cards.
```

This is the part of `SKILL.md` that changes. Without `--instructions`:

```md
These files describe version 1.2.0. …

## Components

- acme-button: A button for the main actions of a screen.
```

With `--instructions docs/ai-instructions.md`:

```md
These files describe version 1.2.0. …

## Instructions of the library team

### Rules for @acme/ui

- Use one filled `acme-button` per screen, for the main action.
- Put every form field in an `acme-card`. Do not nest cards.

## Components

- acme-button: A button for the main actions of a screen.
```

The agent reads `SKILL.md` every time it uses the skill, so keep the rules short: every line costs context. llmify prints the size of `SKILL.md` after each run.

## Where the content comes from

llmify uses [mcpify](https://mcpify.ngnomads.dev/) to read the package: the types, the JSDoc comments and the default values. Inputs and outputs of base classes in the same package are included. With `--docs <folder>` it also reads examples from Storybook, Compodoc or [neo-docs](https://neodocs.ngnomads.dev/) data. Without a written example, it makes one from the API and says so.

It reads files only and never runs library code. The text of the library goes into the files as it is, so read the result before you publish it for a library that is not yours.

Components, directives, pipes and services are included. Abstract classes and entry points for tests are not.

### Optional: ngcode component manifest

[`@ng-nomads/storybook-addon-ngcode`](https://storybook-addon-ngcode.ngnomads.dev) 1.1 and later writes `manifests/ngcode.json` when you run `storybook build` (Storybook 11, with `features.componentsManifest` on; it is on by default in `@storybook/angular-vite`). You do not need it, and there is no new option: give the built Storybook with `--docs storybook-static`, as for other Storybook data.

When the file is there, the pages and the skill references get the stories with ready code (HTML, TS and SCSS) as examples, a "Template slots (ng-template)" section with the context type, and a "Public signals" section. The installed package stays the source of the API. Without the file, the output is the same as before. It needs mcpify 1.2 or later, which reads the manifest.

## Check

```sh
npx @ng-nomads/llmify check llms                           # a folder
npx @ng-nomads/llmify check https://ui.acme.dev/button     # a page of a live site
```

For a folder: the format of `llms.txt`, double links, links without a file, and the size. For a live page also the rules of llms.txt v2: the page needs a Markdown copy and these two tags in its `<head>`:

```html
<link rel="alternate" type="text/markdown" href="/components/acme-button.md">
<link rel="describedby" href="/llms.txt">
```

An error gives exit code 1. A warning does not.

## Run it again

llmify keeps a list of its files in `.llmify.json`. The next run removes pages of items that are gone. It never replaces or removes a file that it did not make.

## Options (CLI reference)

| Option | Meaning |
| --- | --- |
| `-p, --package <name>` | An installed package, from `node_modules`. |
| `--dist <dir>` | A built package folder, instead of `--package`. |
| `--root <dir>` | The folder to search `node_modules` from. Default: the current folder. |
| `--docs <dir>` | A folder with Storybook, Compodoc or neo-docs data. Repeatable. |
| `--exclude <pattern>` | Leave out items. See [Leave out components](#leave-out-components). Repeatable. |
| `--include <pattern>` | Keep only these items. Repeatable. |
| `-o, --out <dir>` | The output folder. Default: `llms`, `skills` or `plugin`. |
| `--instructions <file>` | Your own instructions, in Markdown. |
| `--use-when <text>` | `skill`, `plugin`: more words for the skill description, so that agents pick the skill without its name. See [Use the skill](#use-the-skill-by-name-or-the-agent-picks-it). |
| `--base-url <url>` | `llms`: the address that the files are served from. |
| `--well-known <dir>` | `skill`, `plugin`: also write the files for `npx skills add <domain>`. See [Optional: install with the skills CLI](#optional-install-with-the-skills-cli). |
| `-h, --help` | Show the help. |
| `-v, --version` | Show the version. |
| `--name <name>` | `skill`, `plugin`: the name. Default: `@acme/ui` gives `acme-ui`. |
| `--repo <owner/repo>` | `plugin`: a GitHub repository for the install commands in the README. Default: `node_modules`. |
| `--plugin-version <v>` | `plugin`: the version. Default: the version of the library. |
| `--agents <list>` | `plugin`: `claude`, `codex`, `vibe`, with commas. Default: all. See [Choose the agents](#choose-the-agents). |
| `--plugin-package <name>` | `plugin`: the npm package that ships the plugin, when it is not the library. llmify also writes its `package.json`. See [In its own npm package](#in-its-own-npm-package). |

## Contribute

Add an agent to the flow page: the [Quick start page](https://llmify.ngnomads.dev/start/) page reads its agents, questions and commands from JSON files. See [landing/start/CONTRIBUTING.md](landing/start/CONTRIBUTING.md). For the dev commands, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
