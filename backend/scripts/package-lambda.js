// Builds the zip to upload to AWS Lambda: `npm run package:lambda` in backend/.
//
// backend/ is an npm workspace, so most of its packages live in the repo-root
// node_modules; zipping backend/ as it is would leave them out. This copies the
// app's code into dist/lambda, writes a package.json with every dependency
// pinned to the version installed (and tested) here, installs production
// dependencies there, checks the handler loads, and zips it.
// Output: backend/dist/autolang-backend.zip (git-ignored).

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { createZip } from "../../extension/scripts/build-store.js";

const CODE_DIRS = ["routes/", "services/"];
const DIRECT_UPLOAD_LIMIT = 50 * 1024 * 1024; // larger zips go through S3

/** The app's code: top-level modules plus routes/ and services/. Never tests, tooling, secrets or builds. */
export function runtimeFiles(allFiles) {
  return allFiles.filter(
    file => (!file.includes("/") && file.endsWith(".js")) || CODE_DIRS.some(dir => file.startsWith(dir))
  );
}

/**
 * The package.json that ships: ESM, production dependencies only, each pinned to
 * `installedVersion(name)`. Throws when one isn't installed.
 */
export function lambdaPackageJson(pkg, installedVersion) {
  const dependencies = {};
  const missing = [];
  for (const name of Object.keys(pkg.dependencies ?? {})) {
    const version = installedVersion(name);
    if (version) dependencies[name] = version;
    else missing.push(name);
  }
  if (missing.length > 0) {
    throw new Error(`Not installed: ${missing.join(", ")}. Run npm install in the repo root first.`);
  }
  return { name: pkg.name, version: pkg.version, private: true, type: pkg.type, dependencies };
}

function listFiles(root, dir = root, skip = new Set()) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return skip.has(entry.name) ? [] : listFiles(root, path, skip);
    return [relative(root, path).split(sep).join("/")];
  });
}

/** The version npm installed for a package: backend/node_modules first, then the workspace root. */
function installedVersionFrom(backendDir) {
  const candidates = [join(backendDir, "node_modules"), join(backendDir, "..", "node_modules")];
  return name => {
    for (const modules of candidates) {
      const file = join(modules, name, "package.json");
      if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")).version;
    }
    return undefined;
  };
}

// `shell` is only for npm, which is a .cmd script on Windows; it would mangle quoted arguments.
function run(command, args, cwd, { shell = false } = {}) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit", shell });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed in ${cwd}`);
}

function build() {
  const backendDir = fileURLToPath(new URL("..", import.meta.url));
  const distDir = join(backendDir, "dist");
  const stageDir = join(distDir, "lambda");
  const zipPath = join(distDir, "autolang-backend.zip");

  const pkg = JSON.parse(readFileSync(join(backendDir, "package.json"), "utf8"));
  const shipped = lambdaPackageJson(pkg, installedVersionFrom(backendDir));
  const files = runtimeFiles(listFiles(backendDir, backendDir, new Set(["node_modules", "dist", "tests", "scripts"])));

  rmSync(stageDir, { recursive: true, force: true });
  rmSync(zipPath, { force: true });
  for (const file of files) {
    mkdirSync(dirname(join(stageDir, file)), { recursive: true });
    cpSync(join(backendDir, file), join(stageDir, file));
  }
  writeFileSync(join(stageDir, "package.json"), JSON.stringify(shipped, null, 2) + "\n");

  console.log("Installing production dependencies…");
  run("npm", ["install", "--omit=dev", "--no-workspaces", "--no-audit", "--no-fund"], stageDir, {
    shell: process.platform === "win32"
  });

  // The handler must load in plain Node, the way Lambda loads it.
  run(process.execPath, ["-e", "import('./lambda.js').then(m => { if (typeof m.handler !== 'function') process.exit(1) })"], stageDir);

  const entries = listFiles(stageDir, stageDir, new Set([".bin"]))
    .filter(name => name !== "package-lock.json")
    .map(name => ({ name, data: readFileSync(join(stageDir, name)) }));
  writeFileSync(zipPath, createZip(entries));

  const size = statSync(zipPath).size;
  const mb = (size / 1024 / 1024).toFixed(1);
  console.log(`Wrote ${relative(process.cwd(), zipPath)} (${mb} MB, ${entries.length} files). Handler: lambda.handler`);
  if (size > DIRECT_UPLOAD_LIMIT) {
    console.warn("Over 50 MB: upload it to S3 and point the function at it, instead of uploading directly.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    build();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
