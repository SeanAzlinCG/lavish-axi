import assert from "node:assert/strict";
import { mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { run, stopCommand, VERSION } from "../src/cli.js";
import { stateId } from "../src/paths.js";
import { serve } from "../src/server.js";

async function withTempDir(fn) {
  const dir = await mkdtemp(path.join(tmpdir(), "lavish-discovery-"));
  try {
    return await fn(dir);
  } finally {
    // The spawned server runs with the state dir as its cwd, and Windows refuses to remove a
    // directory that a still-exiting process is in.
    await rm(dir, { recursive: true, force: true, maxRetries: 10 });
  }
}

async function writeArtifact(dir, name = "artifact.html") {
  const artifact = path.join(dir, name);
  await writeFile(artifact, "<!doctype html><html><body>review</body></html>");
  // Session identity is the canonical path, and tmpdir() is behind a symlink on macOS.
  return realpath(artifact);
}

async function withEnv(overrides, fn) {
  const previous = {};
  for (const key of Object.keys(overrides)) previous[key] = process.env[key];
  const previousExitCode = process.exitCode;
  try {
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    return await fn();
  } finally {
    process.exitCode = previousExitCode;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function cliEnv(dir, port) {
  return {
    LAVISH_AXI_PORT: String(port),
    LAVISH_AXI_STATE_DIR: dir,
    LAVISH_AXI_NO_OPEN: "1",
    LAVISH_AXI_IDLE_TIMEOUT_MS: "60000",
  };
}

async function captureCli(args) {
  const write = process.stdout.write;
  let output = "";
  process.stdout.write = (chunk) => {
    output += String(chunk);
    return true;
  };
  try {
    await run(args);
  } finally {
    process.stdout.write = write;
  }
  return output;
}

async function isResolved(promise) {
  return Promise.race([promise.then(() => true), new Promise((resolve) => setTimeout(() => resolve(false), 50))]);
}

async function stateSessions(dir) {
  const raw = await readFile(path.join(dir, "state.json"), "utf8").catch(() => "{}");
  const state = JSON.parse(raw);
  return Object.values(state.sessions || {}).map((session) => session.file);
}

test("a symlinked state directory adopts the daemon started at its target", async () => {
  await withTempDir(async (dir) => {
    const alias = path.join(dir, "alias");
    await symlink(dir, alias, "dir");
    const artifact = await writeArtifact(dir);
    const owner = await serve({
      port: 0,
      stateFile: path.join(dir, "state.json"),
      version: VERSION,
      log: () => {},
      idleTimeoutMs: null,
    });
    try {
      await withEnv(cliEnv(alias, owner.port), async () => {
        const output = await captureCli(["open", artifact, "--no-open"]);
        assert.doesNotMatch(output, /SERVER_ERROR/);
      });
      assert.equal(await isResolved(owner.done), false, "the original daemon was replaced");
      assert.deepEqual(await stateSessions(dir), [artifact]);
      const health = await fetch(`http://127.0.0.1:${owner.port}/health`).then((response) => response.json());
      assert.equal(health.state_id, stateId(path.join(alias, "state.json")));
      assert.equal(health.version, VERSION);
    } finally {
      await owner.close();
    }
  });
});

test("another installation's server on loopback is never used or stopped", { timeout: 20_000 }, async () => {
  await withTempDir(async (dir) => {
    const artifact = await writeArtifact(dir);
    const otherInstallDir = await mkdtemp(path.join(tmpdir(), "lavish-discovery-other-"));
    const otherInstall = await serve({
      port: 0,
      stateFile: path.join(otherInstallDir, "state.json"),
      version: VERSION,
      log: () => {},
      idleTimeoutMs: null,
    });
    try {
      const output = await withEnv(cliEnv(dir, otherInstall.port), () => captureCli(["open", artifact, "--no-open"]));
      assert.match(output, /SERVER_ERROR/);
      assert.doesNotMatch(output, /lavish-discovery-other-/);
      await withEnv(cliEnv(dir, otherInstall.port), () => assert.rejects(stopCommand([]), { code: "SERVER_ERROR" }));
      assert.equal(await isResolved(otherInstall.done), false, "another installation's server was stopped");
      assert.deepEqual(await stateSessions(otherInstallDir), []);
    } finally {
      await otherInstall.close();
      await rm(otherInstallDir, { recursive: true, force: true });
    }
  });
});
