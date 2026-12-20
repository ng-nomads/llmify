# @ng-nomads/llmify

Make AI-ready docs from any Angular library: `llms.txt` files, an agent skill, and a plugin for Claude Code and Codex.

An AI assistant that does not know your library guesses selectors, input names and import paths. llmify reads the **built package** and writes what the assistant needs to know. You write nothing by hand.

| Command | What you get | For |
| --- | --- | --- |
| `llmify llms` | `llms.txt`, `llms-full.txt` and one Markdown page per exported item | Your docs site or your npm package |
| `llmify skill` | One [agent skill](https://agentskills.io) with a reference file per item | A project or a team |
| `llmify plugin` | The skill with the manifests, to ship in your npm package | All users of your library |
| `llmify check` | The problems of an `llms.txt` folder or a live site | CI |

## Get started

You need Node 20 or later and a built Angular package (Angular 12 or later).

```sh
npx @ng-nomads/llmify llms --dist dist/ui            # the library that you build
npx @ng-nomads/llmify llms --package @acme/ui        # a library from node_modules
npx @ng-nomads/llmify check llms
```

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
npx @ng-nomads/llmify skill --package @acme/ui --out .agents/skills    # Codex and others
```

See [One skill per library](#one-skill-per-library-the-context-stays-small) for the reason.

### `llmify plugin`

```text
plugin/
├── .claude-plugin/          plugin.json and marketplace.json for Claude Code
├── .codex-plugin/           plugin.json for Codex
├── .agents/plugins/         marketplace.json for Codex
├── skills/acme-ui/          the skill, the same for both
└── README.md                how to install it
```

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
```

Use the folder name `plugin`: the generated README names it. If the package has a `files` list, add `plugin` to it.

#### In a GitHub repository

With a repository, users can install the plugin without the library. llmify does not create the repository. `--repo` only puts its name into the install commands of the README:

```sh
npx @ng-nomads/llmify plugin --dist dist/ui --repo acme/ui-plugin
```

Push the content of `plugin/` to that repository. The users then run `claude plugin marketplace add acme/ui-plugin`.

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

## One skill per library: the context stays small

llmify makes **one skill per library, not one per component**. An agent keeps the description of every skill in its context, in every session. 150 components as 150 skills would use that space all the time, and the agent would find it harder to pick the right one. So each component is a reference file inside the skill of the library. The agent opens it only when it needs it.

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

The text goes into `SKILL.md` or `llms.txt`, before the list of items.

## Where the content comes from

llmify uses [mcpify](https://mcpify.ngnomads.dev/) to read the package: the types, the JSDoc comments and the default values. Inputs and outputs of base classes in the same package are included. With `--docs <folder>` it also reads examples from Storybook, Compodoc or [neo-docs](https://neodocs.ngnomads.dev/) data. Without a written example, it makes one from the API and says so.

It reads files only and never runs library code. The text of the library goes into the files as it is, so read the result before you publish it for a library that is not yours.

Components, directives, pipes and services are included. Abstract classes and entry points for tests are not.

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

## Options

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
| `--base-url <url>` | `llms`: the address that the files are served from. |
| `--name <name>` | `skill`, `plugin`: the name. Default: `@acme/ui` gives `acme-ui`. |
| `--repo <owner/repo>` | `plugin`: a GitHub repository for the install commands in the README. Default: `node_modules`. |
| `--plugin-version <v>` | `plugin`: the version. Default: the version of the library. |

## License

MIT
