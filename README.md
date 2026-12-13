# Lavish Editor for CaseGuild

Review a local HTML file in a browser. Annotate text or elements, attach images, edit a Mermaid whiteboard, and send feedback to an agent running on the same machine. Saving the source file refreshes the review. Export writes a separate HTML file.

Fork of kunchenguid/lavish-axi at 952b80866d6076773667e1b2ff2abe22eb79fd97, vetted 2026-12-12; auto-update, remote fetches and telemetry removed.

## Install

Use Git, Node.js 24, pnpm 11.1.1 and a current browser. Run these commands in a permanent location. The first install needs registry access for the locked dependencies.

```sh
git clone https://github.com/SeanAzlinCG/lavish-axi.git
cd lavish-axi
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/dist/cli.mjs" "$HOME/.local/bin/lavish-axi"
export PATH="$HOME/.local/bin:$PATH"
lavish-axi --version
```

Keep `~/.local/bin` on the agent's PATH. If the symlink already exists, check where it points before replacing it. The CLI and optional integrations use this checkout. Rebuild after changing the source.

## Review a file

Put the HTML and only its intended assets in a dedicated directory. **Lavish can serve other files in that directory, including hidden files.** Use trusted HTML. The server listens only on `127.0.0.1`, but other local processes can reach it. Do not expose the port through a proxy or tunnel, with one exception: to review from another computer, forward the same port from that computer's own loopback over SSH (`ssh -L 127.0.0.1:4387:127.0.0.1:4387 <host>`, or the [ssh-links](https://github.com/SeanAzlinCG/herdr-layouts/tree/main/pbr-layout/mods/ssh-links) mod, which does that on a Cmd-click). The forward must listen on `127.0.0.1` only, never on `0.0.0.0` or with `GatewayPorts`, and while it runs, local processes on that computer can reach the server too.

```sh
lavish-axi ./review.html
lavish-axi poll ./review.html
```

In the browser, select an element or text, add a note, then choose **Send to Agent**. The poll returns the feedback. After editing the file, the agent can reply and wait again:

```sh
lavish-axi poll ./review.html --agent-reply "I revised the heading."
```

- `lavish-axi` lists sessions. Use `--no-open` when resuming without another tab or `--no-gate` to skip the initial layout check. Layout warnings reach the agent only when queued.
- Only one poll can listen at a time. `--owner <label>` names it. `--takeover` replaces it. On `browser_disconnected`, ask the reviewer before resuming. On `ended`, stop polling. A browser-ended session requires explicit `--reopen`.
- `lavish-axi reply ./review.html --agent-reply "Done."` replies without waiting. Use `--agent-reply-file <path>` for longer replies or `-` for stdin.
- `lavish-axi export ./review.html` writes `review.export.html` beside the original. Use `--out <path>` to choose a destination. The browser's **More → Export standalone HTML** uses the same transformation.
- `lavish-axi end ./review.html` ends one session. `lavish-axi stop` shuts down the server. Use `lavish-axi server --verbose` for foreground diagnostics.

The preview restricts external resources. Export inlines supported local assets, including bundled `/design/` resources. It does not download remote references or remove scripts from your source. **Opening an export outside Lavish can load remote content.** Review warnings and inspect the HTML before distributing it.

## Optional integrations

`lavish-axi setup hooks` writes startup hooks for Claude Code, Codex, OpenCode and GitHub Copilot CLI. Restart the agent afterward. Disabled Codex hooks stay disabled. `lavish-axi setup plugin` registers this checkout with installed VS Code, Cursor and Copilot CLI clients. Reload the clients after registration. Neither command is required for manual review.

Use only approved agents for case material. An agent can send session context, feedback and attachments to its provider under its own settings.

`lavish-axi design` prints local asset snippets. `lavish-axi playbook` lists layout guides. Copy trusted `.excalidrawlib` files into `excalidraw-libraries/` under the state directory and run `lavish-axi libraries` to list usable items and skipped files.

## Configuration and limits

Set these environment variables before starting the server. Stop an existing server first. State, attachments and `server.log` may contain sensitive information.

- `LAVISH_AXI_STATE_DIR` defaults to `~/.lavish-axi-local/`. `LAVISH_AXI_PORT` defaults to `4387`. `LAVISH_AXI_NO_OPEN=1` suppresses browser launch. `LAVISH_AXI_DEBUG=1` enables verbose logs.
- `LAVISH_AXI_IDLE_TIMEOUT_MS` defaults to 30 minutes. `LAVISH_AXI_DISCONNECT_GRACE_MS` defaults to 10 seconds. Set either to `0` or `off` to disable that timer.
- `LAVISH_AXI_DIAGNOSTIC_VIEWPORTS` defaults to `mobile,compact,desktop`. `LAVISH_AXI_HERDR_CHIME=1` requests a notification for indefinite polls in a Herdr pane.
- `LAVISH_AXI_MAX_ATTACHMENTS_PER_PROMPT` defaults to 4. `LAVISH_AXI_MAX_ATTACHMENT_BYTES` and `LAVISH_AXI_MAX_PROMPT_ATTACHMENT_BYTES` default to 10 MiB per image and 25 MiB per prompt. An invalid attachment rejects the whole send.
- `LAVISH_AXI_ATTACHMENT_TTL_MS` defaults to 7 days for unreferenced attachments. `LAVISH_AXI_MAX_ATTACHMENT_DISK_MB` defaults to 512 MiB. Set either to `0` or `off` to disable that limit.
- `LAVISH_AXI_EXPORT_MAX_ASSET_BYTES` and `LAVISH_AXI_EXPORT_MAX_BUNDLE_BYTES` default to 10 MiB per asset and 25 MiB total. Oversized assets may remain external.
