#!/usr/bin/env node
/**
 * Documentation consistency gate.
 *
 * Documentation drift is the failure mode this gate exists for: after a host
 * upgrade it is easy to update README while leaving a stale SDK version or audit
 * claim in SECURITY.md. Every rule below is machine-checkable, and every
 * baseline declaration must be *present*, so restructuring a table fails loudly
 * instead of silently disabling the check.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, resolve, relative, sep } from "node:path";

const root = resolve(process.env.DOCS_ROOT ?? ".");
const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const lock = JSON.parse(await readFile(join(root, "package-lock.json"), "utf8"));

const version = pkg.version;
const sdkVersion = pkg.dependencies?.["@opencode/plugin"];
const failures = [];
const fail = (file, message) => failures.push(`${file}: ${message}`);

const SKIP_DIRS = new Set(["node_modules", ".git", ".host", "dist", "coverage", ".npm-cache"]);

async function collect(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      out.push(...(await collect(join(dir, entry.name))));
    } else if (entry.name.endsWith(".md")) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

const docs = await collect(root);
const rel = (file) => relative(root, file).split(sep).join("/");
const text = new Map();
for (const file of docs) text.set(rel(file), await readFile(file, "utf8"));

/* ---------------------------------------------------------------- 1. links -- */
const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
for (const [file, body] of text) {
  for (const match of body.matchAll(LINK)) {
    const target = match[1];
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) continue; // absolute URL
    if (target.startsWith("#")) continue; // same-page anchor
    const [pathPart] = target.split("#");
    if (!pathPart) continue;
    const resolved = resolve(dirname(join(root, file)), decodeURI(pathPart));
    try {
      await stat(resolved);
    } catch {
      fail(file, `broken relative link -> ${target}`);
    }
  }
}

/* ------------------------------------------------------------- 2. commands -- */
// ENGINEERING.md documents the shared standard for both plugin repositories, so it
// names commands that only exist in the sibling Headers repository.
const SIBLING_SCRIPTS = { "docs/ENGINEERING.md": new Set(["test:tui", "test:host:smoke"]) };
const NPM_RUN = /npm run ([a-z][a-z0-9:._-]*)/g;
const NODE_TOOL = /node (tools\/[a-z0-9:._-]+\.mjs)/g;
for (const [file, body] of text) {
  for (const match of body.matchAll(NPM_RUN)) {
    if (SIBLING_SCRIPTS[file]?.has(match[1])) continue;
    if (!pkg.scripts?.[match[1]]) fail(file, `documents unknown script "npm run ${match[1]}"`);
  }
  for (const match of body.matchAll(NODE_TOOL)) {
    try {
      await stat(join(root, match[1]));
    } catch {
      fail(file, `documents missing tool "${match[1]}"`);
    }
  }
}

/* -------------------------------------------------------------- 3. version -- */
if (lock.packages?.[""]?.version !== version) {
  fail("package-lock.json", `root version ${lock.packages?.[""]?.version} != package.json ${version}`);
}
const DECLARED_VERSIONS = [
  ["README.md", `插件 **v${version}**`],
  ["README.en.md", `plugin **v${version}**`],
  ["docs/RELEASING.md", `**v${version}（严格固定）**`],
  ["AGENTS.md", `\`${version}\``],
  ["CONTRIBUTING.md", `**v${version}**`],
];
for (const [file, needle] of DECLARED_VERSIONS) {
  const body = text.get(file);
  if (body === undefined) fail(file, "missing document");
  else if (!body.includes(needle)) fail(file, `must declare plugin version as "${needle}"`);
}

/* ------------------------------------------------------------- 4. baselines -- */
// Every capture group in every pattern below must equal the pinned SDK version,
// and each pattern must match at least once.
const BASELINES = {
  "README.md": [
    /\*\*OpenCode (\d+\.\d+\.\d+)(?: \/ SDK (\d+\.\d+\.\d+))?\*\*/g,
    /\| OpenCode \| \*\*(\d+\.\d+\.\d+)\*\*/g,
  ],
  "README.en.md": [
    /\*\*OpenCode (\d+\.\d+\.\d+)(?: \/ SDK (\d+\.\d+\.\d+))?\*\*/g,
    /\| OpenCode \| \*\*(\d+\.\d+\.\d+)\*\*/g,
  ],
  "docs/COMPATIBILITY.md": [
    /\| 目标宿主 \| OpenCode \*\*(\d+\.\d+\.\d+)\*\*/g,
    /\| 构建\/类型 SDK \| `@opencode\/plugin` \*\*(\d+\.\d+\.\d+)\*\*/g,
  ],
  "docs/DEPLOYMENT.md": [
    /\| 宿主 \| OpenCode (\d+\.\d+\.\d+) \|/g,
    /\| SDK \| `@opencode\/plugin` (\d+\.\d+\.\d+)（精确锁定）/g,
  ],
  "docs/OPERATIONS.md": [
    /\| 宿主 \| OpenCode (\d+\.\d+\.\d+) \|/g,
    /\| SDK \| (\d+\.\d+\.\d+) \|/g,
  ],
  "docs/DEVELOPMENT.md": [/\| `@opencode\/plugin` \| (\d+\.\d+\.\d+) \|/g],
  "docs/ARCHITECTURE.md": [/精确锁定为 \*\*(\d+\.\d+\.\d+)\*\*/g],
  "SECURITY.md": [/精确锁定为 (\d+\.\d+\.\d+)/g, /OpenCode (\d+\.\d+\.\d+) \/ SDK (\d+\.\d+\.\d+)/g],
  "docs/VALIDATION.md": [
    /本地 OpenCode (\d+\.\d+\.\d+) \/ 精确 SDK `@opencode\/plugin` (\d+\.\d+\.\d+)/g,
  ],
};

for (const [file, patterns] of Object.entries(BASELINES)) {
  const body = text.get(file);
  if (body === undefined) {
    fail(file, "missing document");
    continue;
  }
  for (const pattern of patterns) {
    const matches = [...body.matchAll(pattern)];
    if (matches.length === 0) {
      fail(file, `baseline declaration not found for ${pattern}; keep the documented table row`);
      continue;
    }
    for (const match of matches) {
      for (const captured of match.slice(1)) {
        if (captured !== undefined && captured !== sdkVersion) {
          fail(file, `stale SDK/host baseline ${captured}; expected ${sdkVersion}`);
        }
      }
    }
  }
}

/* ---------------------------------------------------------- 5. entry shape -- */
if (pkg.exports?.["."] !== "./dist/index.js") {
  fail("package.json", `exports["."] must be "./dist/index.js"`);
}
if (!pkg.files?.includes("docs")) fail("package.json", `files must ship "docs"`);

/* ------------------------------------------------------------------- report -- */
if (failures.length > 0) {
  console.error(`Documentation check failed (${failures.length}):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `Documentation consistent: ${docs.length} files, plugin v${version}, host ${sdkVersion}`,
  );
}
