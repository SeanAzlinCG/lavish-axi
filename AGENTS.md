# Working on Lavish

Use Node.js 24 and pnpm 11.1.1. Source is ESM JavaScript checked with TypeScript `checkJs`.

## Build and test

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
node --test test/server.test.js
pnpm run check
```

`check` rebuilds, runs ESLint, Prettier, type checking and the Node tests, then checks generated skill and plugin files. Browser suites require `chrome-devtools-axi` and `LAVISH_AXI_BROWSER_E2E=1`. Isolate server tests with a temporary `LAVISH_AXI_STATE_DIR` and an ephemeral port. Use synthetic documents and a temporary home for hook tests.

## Layout and conventions

- `src/cli.js` owns commands, session discovery and help. Handle version flags before creating state. `src/paths.js` resolves file identity by real path.
- `src/server.js` serves the editor, artifact and whiteboard frames. `src/chrome-client.js` handles the review UI. Keep listeners on `127.0.0.1`, validate Host and Origin, and preserve sandbox and content security policies. Treat file contents, frame messages and snapshots as untrusted input.
- `src/export-bundle.js` reads local assets only. Confine paths before and after resolving symlinks. Do not fetch unresolved references. See [invariants](docs/invariants.md) for session and export behavior.
- `src/design-reference.js` and `src/playbooks.js` supply guidance. `scripts/build.js` bundles the CLI, web UI, design assets and fonts. Check the local fallback when changing Excalidraw. `pnpm run build:previews` builds the optional design samples.
- Edit `src/skill.js` or `src/plugin.js`, then run `pnpm run build:skill` or `pnpm run build:plugin`. Do not hand-edit generated outputs. `CLAUDE.md` imports this file.
- Keep `vendor/axi-sdk-js` local and preserve its license. Do not change user preferences during hook setup. Keep dependency downloads at install time and test the built CLI without network access.
