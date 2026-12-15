import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLAUDE_CODE_ONLY_SKILLS, OTHER_HOSTS, PACKAGE_FIELDS, antigravityBranch, plainPackage, pluginBranch } from "../../scripts/plugin-branch.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** Every file under `dir`, relative, with `/` between folders. */
function filesOf(dir, rel = "") {
  return readdirSync(join(dir, rel), { withFileTypes: true }).flatMap((e) => {
    const path = rel === "" ? e.name : `${rel}/${e.name}`;
    return e.isDirectory() ? filesOf(dir, path) : [path];
  });
}

// The package as npm packs it, once for every test here: the Publish workflow makes both branch trees from it.
let tmp;
let tgz;
before(() => {
  tmp = mkdtempSync(join(tmpdir(), "gemworks-plugin-branch-"));
  tgz = execFileSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", tmp], { cwd: root, encoding: "utf8", shell: process.platform === "win32" }).trim().split(/\r?\n/).pop();
}, { timeout: 120_000 });
after(() => { if (tmp !== undefined) rmSync(tmp, { recursive: true, force: true }); });

/** The packed package unpacked into a folder of its own under the temp folder. */
function unpacked(name) {
  const dir = join(tmp, name);
  mkdirSync(dir);
  // tar on Windows reads `C:` in a path as a remote host, and not every tar there takes `\`: a relative name with `/`.
  execFileSync("tar", ["-xzf", `../${tgz}`, "--strip-components=1"], { cwd: dir });
  return dir;
}

test("package.json on the claude-plugin branch keeps only the fields the directory accepts", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const plain = plainPackage(pkg);
  assert.deepEqual(Object.keys(plain).filter((k) => !PACKAGE_FIELDS.includes(k)), []);
  assert.equal(plain.version, pkg.version, "the bridge reads its version from it");
  assert.equal(plain.type, "module", "dist/ is ES modules");
  for (const gone of ["bin", "scripts", "dependencies", "devDependencies", "exports", "files"]) assert.equal(plain[gone], undefined, gone);
});

test("the claude-plugin branch is the packed plugin without the other hosts' files, with the bundle's sources", { timeout: 120_000 }, () => {
  const dir = unpacked("claude-plugin");
  pluginBranch(dir, root);

  for (const name of OTHER_HOSTS) assert.ok(!existsSync(join(dir, name)), `${name} is another host's`);
  for (const kept of [".claude-plugin/plugin.json", "hooks/modules.json", "hooks/register.tsx", "dist/gemworks.mjs", "skills", "flows", "README.md", "LICENSE", "src/bridge.ts", "tsconfig.json", "scripts/bundle.mjs"]) {
    assert.ok(existsSync(join(dir, kept)), `${kept} is on the branch`);
  }
  const files = filesOf(dir);
  assert.deepEqual(files.filter((f) => /\.test\.[cm]?[jt]sx?$/.test(f)), [], "no test file comes in with src/");
  assert.deepEqual(files.filter((f) => f.endsWith(".map")), [], "no source map, even from a dist/ the coverage run built");
  // The directory refuses a plugin past 512 files, or with a file not an image or font of 256 KiB or more; the hooks
  // module alone passes that size, as it cannot be split (hooks-split.test.mjs), and goes to appeal.
  assert.ok(files.length <= 512, `${files.length} files`);
  const big = files.filter((f) => f !== "hooks/register.tsx" && !/\.(png|jpe?g|gif|webp|svg|woff2?|ttf|otf)$/i.test(f) && statSync(join(dir, f)).size >= 256 * 1024);
  assert.deepEqual(big, []);
});

test("the plugin branch is what `agy plugin install` reads: the package less the Claude Code-only skills, with every file its manifest, hooks, MCP config and README name", () => {
  const dir = unpacked("plugin");
  const whole = filesOf(dir);
  antigravityBranch(dir);
  // Antigravity lists every folder under skills/ on the plugin's Marketplace page: the ones only Claude Code can run go,
  // and nothing else does.
  const only = CLAUDE_CODE_ONLY_SKILLS.map((rel) => rel.split("\\").join("/"));
  assert.deepEqual(only, ["skills/split-session"]);
  assert.deepEqual(filesOf(dir), whole.filter((f) => !only.some((s) => f.startsWith(`${s}/`))));
  assert.ok(existsSync(join(dir, "skills", "gemworks-mcp", "SKILL.md")), "the MCP hosts' skill stays");
  assert.ok(existsSync(join(dir, ".antigravity-plugin", "README.md")), "the Marketplace page's README is on the branch");
  const manifest = JSON.parse(readFileSync(join(dir, ".antigravity-plugin", "plugin.json"), "utf8"));
  assert.equal(manifest.name, "gemworks");
  assert.equal(manifest.version, JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version);
  for (const rel of [manifest.logo, ...manifest.skills]) assert.ok(existsSync(join(dir, rel)), `the manifest names ${rel}`);

  // Antigravity runs a hook with the plugin root as its folder, and expands ${PLUGIN_ROOT} in an MCP server's args.
  const named = (text) => [...text.matchAll(/(?:\.\/|\$\{PLUGIN_ROOT\}\/)([\w./-]+\.m?js)/g)].map((m) => m[1]);
  const hooks = named(readFileSync(join(dir, "hooks.json"), "utf8"));
  const servers = named(readFileSync(join(dir, "mcp_config.json"), "utf8"));
  assert.ok(hooks.length > 0 && servers.length > 0, "hooks.json and mcp_config.json each start gemworks");
  for (const rel of [...hooks, ...servers]) assert.ok(existsSync(join(dir, rel)), `${rel} is on the branch`);
});

test("the Publish workflow commits the package less the Claude Code-only skills to plugin and the cut to claude-plugin, and the docs install Antigravity's from plugin", () => {
  const workflow = readFileSync(join(root, ".github", "workflows", "publish.yml"), "utf8");
  assert.match(workflow, /tar -czf "\$RUNNER_TEMP\/trees\/plugin\.tgz" -C "\$RUNNER_TEMP\/antigravity" \./, "plugin gets the tarball as packed");
  assert.match(workflow, /node scripts\/plugin-branch\.mjs "\$RUNNER_TEMP\/claude" \./, "claude-plugin gets the cut");
  assert.doesNotMatch(workflow, /plugin-branch\.mjs "\$RUNNER_TEMP\/antigravity"/, "Antigravity's tree never gets the Claude Code cut");
  assert.match(workflow, /node scripts\/plugin-branch\.mjs --antigravity "\$RUNNER_TEMP\/antigravity"\r?\n\s+tar -czf "\$RUNNER_TEMP\/trees\/plugin\.tgz"/, "it loses only the Claude Code-only skills, before it is packed");
  assert.match(workflow, /commit_tree plugin "\$RUNNER_TEMP\/trees\/plugin\.tgz"/);
  assert.match(workflow, /commit_tree claude-plugin "\$RUNNER_TEMP\/trees\/claude-plugin\.tgz"/);
  for (const doc of ["hosts.md", "hosts.zh.md"]) {
    assert.match(readFileSync(join(root, "docs", doc), "utf8"), /agy plugin install https:\/\/github\.com\/geml-spec\/gemworks\/tree\/plugin\b/, `docs/${doc}`);
  }
});
