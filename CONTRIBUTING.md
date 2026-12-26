# Contributing

Thank you for your help.

## Develop

You need Node 20 or later.

```sh
npm install
npm run check   # type check
npm run build   # compile the CLI to dist/
npm test        # run the tests (the flow page test builds the CLI first)
```

## The "Find your commands" page

The page `landing/start/` gets its questions, agents and commands from JSON files.
To add an AI agent, a question or a path, see [landing/start/CONTRIBUTING.md](landing/start/CONTRIBUTING.md).

## Pull requests

- Keep a change small and about one subject.
- Add or change a test for each change of behaviour.
- Make sure that `npm test` passes.
