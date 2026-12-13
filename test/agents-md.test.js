import assert from "node:assert/strict";
import { readFile, lstat } from "node:fs/promises";
import test from "node:test";

const CLAUDE_POINTER = `<!-- Points Claude at AGENTS.md via import; edit AGENTS.md, not this file. -->
@AGENTS.md
`;

test("CLAUDE.md is a real pointer file importing AGENTS.md, not a symlink", async () => {
  const claude = new URL("../CLAUDE.md", import.meta.url);
  const [stats, contents] = await Promise.all([lstat(claude), readFile(claude, "utf8")]);

  // A symlink here is a footgun: writing to CLAUDE.md would follow it and
  // destroy AGENTS.md. The `@AGENTS.md` import loads the same content with no
  // extra turns, and a stray write only clobbers this two-line file.
  assert.equal(stats.isSymbolicLink(), false);
  assert.equal(contents, CLAUDE_POINTER);
});
