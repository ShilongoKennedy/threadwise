/**
 * Build Fairway's isolated static app into Threadwise's public/fairway.
 *
 * Fairway has its own React/Three/Vite pins. Installing and building it here
 * keeps those pins out of Threadwise's dependency graph and out of the
 * Threadwise bundle.
 */
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fairway = join(root, "fairway");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function invoke(args) {
  const result = spawnSync(npm, args, { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

if (!existsSync(join(fairway, "node_modules"))) {
  console.log("Installing Fairway's isolated toolchain...");
  const args = ["ci", "--prefix", fairway, "--include=dev", "--no-audit", "--no-fund"];
  let status = invoke(args);
  if (status !== 0) {
    // Some local npm caches contain root-owned files. Retry in an isolated
    // cache instead of failing the whole deployment build for that reason.
    console.warn("Default npm cache failed; retrying with a temporary cache...");
    status = invoke([...args, "--cache", join(tmpdir(), "fairway-npm-cache")]);
  }
  if (status !== 0) process.exit(status);
}

const status = invoke(["run", "build", "--prefix", fairway]);
if (status !== 0) process.exit(status);
