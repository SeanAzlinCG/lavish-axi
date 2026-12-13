import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { isVersionOnlyArgv, VERSION } from "../src/cli.js";

const execFileAsync = promisify(execFile);
const BIN = fileURLToPath(new URL("../bin/lavish-axi.js", import.meta.url));

test("isVersionOnlyArgv matches exactly the SDK's version-flag shapes", () => {
  for (const flag of ["--version", "-v", "-V"]) {
    assert.equal(isVersionOnlyArgv([flag]), true);
  }
  for (const argv of [[], ["--help"], ["open"], ["--version", "extra"], ["open", "--version"]]) {
    assert.equal(isVersionOnlyArgv(argv), false);
  }
});

test("--version prints the version without creating state", async (t) => {
  const stateParent = await mkdtemp(path.join(tmpdir(), "lavish-version-"));
  t.after(() => rm(stateParent, { recursive: true, force: true }));
  const stateDir = path.join(stateParent, "state");
  const env = { ...process.env, LAVISH_AXI_STATE_DIR: stateDir };
  for (const flag of ["--version", "-v", "-V"]) {
    const { stdout } = await execFileAsync(process.execPath, [BIN, flag], { env });
    assert.equal(stdout, `${VERSION}\n`);
  }
  assert.equal(existsSync(stateDir), false);
});
