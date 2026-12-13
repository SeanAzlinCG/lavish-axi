import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const LOOPBACK_HOST = "127.0.0.1";
export const IPV6_LOOPBACK_HOST = "::1";

export function stateDir() {
  return process.env.LAVISH_AXI_STATE_DIR || path.join(os.homedir(), ".lavish-axi-local");
}

export function stateFile() {
  return path.join(stateDir(), "state.json");
}

// A CLI can only adopt or stop a server using its own state file. Resolve the
// directory because state.json may not exist when the server starts.
export function stateId(file = stateFile()) {
  const directory = path.dirname(path.resolve(file));
  let canonicalDirectory;
  try {
    canonicalDirectory = realpathSync(directory);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    canonicalDirectory = directory;
  }
  return createHash("sha256")
    .update(path.join(canonicalDirectory, path.basename(file)))
    .digest("hex")
    .slice(0, 16);
}

export function serverLogFile() {
  return path.join(stateDir(), "server.log");
}

export async function ensureStateDir() {
  await mkdir(stateDir(), { recursive: true });
}

export function defaultPort() {
  return Number(process.env.LAVISH_AXI_PORT || 4387);
}
