// Turn an unpacked @geml/gemworks package into what the `claude-plugin` branch holds: the Claude Code plugin alone,
// for Anthropic's plugin directory, which reads the plugin from that branch and scans every file in it. The `plugin`
// branch keeps the package for Antigravity, which needs at its root the very files this cut removes; one branch
// cannot serve both listings. Antigravity's tree loses only the skills that work on Claude Code's transcripts alone
// (`--antigravity`): Antigravity loads every folder under skills/ and lists it on the plugin's Marketplace page, while
// its board, like every web host's, cannot edit a conversation (WEB_CAN.edit), so nothing there runs them.
//
// The npm package carries every host's entry; the directory refuses, from an organization that is not Verified, what
// Claude Code does not read: Antigravity's root hooks.json and mcp_config.json, the other hosts' manifests and skills
// (host-skills/ shows `npx` install lines), DeepSeek Harness's client.js and patch, and a package.json with fields
// outside its list (bin, scripts, dependencies, exports, dsh, pi…). Those go. The directory also asks for "the source
// files the bundle was built from": src/, tsconfig.json and scripts/bundle.mjs come in from the checkout.
//
// The bridge still reads package.json for its version and dist/ is ES modules, so package.json stays, cut to the
// fields the directory allows.
// Usage: node scripts/plugin-branch.mjs <unpacked package folder> [checkout, default: this one]
//        node scripts/plugin-branch.mjs --antigravity <unpacked package folder>
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** What Claude Code never reads, at the top of the package. */
export const OTHER_HOSTS = [
  ".codex-plugin", ".codexignore", "codex", ".antigravity-plugin", "hooks.json", "mcp_config.json",
  "client.js", "cordis.patch.yml", "host-skills",
];

/** Skills that act on Claude Code's own transcripts: no other host can run them. */
export const CLAUDE_CODE_ONLY_SKILLS = [join("skills", "split-session")];

/** The package as Antigravity's `plugin` branch holds it: whole, but for the skills only Claude Code can run. */
export function antigravityBranch(dir) {
  for (const rel of CLAUDE_CODE_ONLY_SKILLS) {
    if (!existsSync(join(dir, rel))) throw new Error(`plugin-branch: ${rel} is not in ${dir}`);
    rmSync(join(dir, rel), { recursive: true });
  }
}

/** The package.json fields the directory accepts from an organization that is not Verified. */
export const PACKAGE_FIELDS = [
  "name", "displayName", "version", "description", "keywords", "homepage", "bugs", "license", "author", "contributors",
  "maintainers", "funding", "repository", "private", "type", "files", "engines", "$schema",
];

/** What the bundle was built from, copied in from the checkout. */
export const SOURCES = ["src", "tsconfig.json", join("scripts", "bundle.mjs")];

/** package.json with only the allowed fields; `engines` keeps plain versions only. */
export function plainPackage(pkg) {
  const out = {};
  for (const key of PACKAGE_FIELDS) if (pkg[key] !== undefined) out[key] = pkg[key];
  // `files` named what the npm package ships; the branch is not packed, and the list would name what it left out.
  delete out.files;
  return out;
}

/** Every source map under `dir`: the coverage run builds dist/ with them, and a pack made then would carry them. */
function mapsUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? mapsUnder(join(dir, e.name)) : e.name.endsWith(".map") ? [join(dir, e.name)] : []);
}

export function pluginBranch(dir, checkout) {
  for (const name of OTHER_HOSTS) rmSync(join(dir, name), { recursive: true, force: true });
  for (const map of mapsUnder(dir)) rmSync(map);
  const pkgPath = join(dir, "package.json");
  writeFileSync(pkgPath, `${JSON.stringify(plainPackage(JSON.parse(readFileSync(pkgPath, "utf8"))), null, 2)}\n`);
  for (const rel of SOURCES) {
    const from = join(checkout, rel);
    if (!existsSync(from)) throw new Error(`plugin-branch: ${rel} is not in ${checkout}`);
    cpSync(from, join(dir, rel), { recursive: true, filter: (p) => !/\.test\.[cm]?[jt]sx?$/.test(p) });
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === "--antigravity") {
  if (process.argv[3] === undefined) { console.error("usage: node scripts/plugin-branch.mjs --antigravity <unpacked package folder>"); process.exit(2); }
  antigravityBranch(resolve(process.argv[3]));
} else if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, checkout = fileURLToPath(new URL("..", import.meta.url))] = process.argv.slice(2);
  if (dir === undefined) { console.error("usage: node scripts/plugin-branch.mjs <unpacked package folder> [checkout]"); process.exit(2); }
  pluginBranch(resolve(dir), resolve(checkout));
}
