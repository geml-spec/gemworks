import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const here = new URL("..", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("../package.json", here), "utf8"));

test("package identity: the renamed bundle", () => {
  assert.equal(pkg.name, "@geml/gemworks");
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  const lock = JSON.parse(readFileSync(new URL("../package-lock.json", here), "utf8"));
  const claude = JSON.parse(readFileSync(new URL("../.claude-plugin/plugin.json", here), "utf8"));
  const codex = JSON.parse(readFileSync(new URL("../.codex-plugin/plugin.json", here), "utf8"));
  const antigravity = JSON.parse(readFileSync(new URL("../.antigravity-plugin/plugin.json", here), "utf8"));
  assert.deepEqual([lock.version, lock.packages[""].version, claude.version, codex.version, antigravity.version], Array(5).fill(pkg.version), "every manifest names the package's version: the board shows the plugin's, so a bump that missed one would say the wrong version");
  assert.deepEqual([claude.license, codex.license, antigravity.license], [pkg.license, pkg.license, pkg.license], "every manifest names the package's license");
  const board = readFileSync(new URL("../src/shell/board-app.ts", here), "utf8");
  assert.ok(board.includes(`const LICENSE = '${pkg.license}'`), "the about dialog says the package's license");
  assert.ok(board.includes(`const REPO = '${pkg.homepage}'`), "the about and upgrade dialogs link this project's repository");
  assert.equal(pkg.bugs, `${pkg.homepage}/issues`, "the about dialog's feedback link is the package's bugs page");
  assert.equal(pkg.bin["gemworks"], "dist/cli.js");
  assert.equal(pkg.dsh.bundle.patch, "./cordis.patch.yml");
  assert.deepEqual([...pkg.files].sort(), [".antigravity-plugin/README.md", ".antigravity-plugin/plugin.json", ".claude-plugin/plugin.json", ".codex-plugin/plugin.json", ".codexignore", "CHANGELOG.md", "LICENSE", "THIRD_PARTY_NOTICES.md", "assets", "client.js", "codex", "cordis.patch.yml", "dist", "flows", "hooks", "hooks.json", "host-skills", "mcp_config.json", "skills"]);
  assert.equal(pkg.scripts.postinstall, undefined, "no lifecycle scripts: installing must never need allowBuilds");
});

test("the split-session skill ships with the plugin: the board's 从这里拆分 and 删除 hand the model its script", () => {
  const skill = readFileSync(new URL("../skills/split-session/SKILL.md", here), "utf8");
  assert.match(skill, /^name: split-session$/m);
  assert.match(skill, /split-session\.mjs/);
  const script = readFileSync(new URL("../skills/split-session/split-session.mjs", here), "utf8");
  assert.match(script, /^import fs from 'node:fs';$/m, "plain Node, no dependencies");
  assert.match(script, /if \(cmd === 'list'\) cmdList\(\);/);
  assert.match(script, /else if \(cmd === 'split'\) cmdSplit\(\);/);
});

test("the skills: Claude Code reads gemworks's own from skills/ and depends on the geml plugin for its two; the hosts that read one folder read host-skills/, gemworks's two word for word and the geml plugin's two as copies", () => {
  const claude = JSON.parse(readFileSync(new URL("../.claude-plugin/plugin.json", here), "utf8"));
  assert.deepEqual(claude.dependencies, ["geml@geml"]);
  assert.ok(!existsSync(new URL("../skills/geml", here)) && !existsSync(new URL("../skills/geml-code-graph", here)), "no copy where Claude Code loads skills");
  assert.ok(existsSync(new URL("../host-skills/geml/SKILL.md", here)));
  assert.ok(existsSync(new URL("../host-skills/geml-code-graph/SKILL.md", here)));
  for (const f of ["gemworks-mcp/SKILL.md", "split-session/SKILL.md", "split-session/split-session.mjs"]) {
    assert.equal(readFileSync(new URL(`../host-skills/${f}`, here), "utf8"), readFileSync(new URL(`../skills/${f}`, here), "utf8"), `${f}: the same in both`);
  }
  assert.deepEqual(pkg.pi.skills, ["./host-skills"]);
  assert.equal(JSON.parse(readFileSync(new URL("../.codex-plugin/plugin.json", here), "utf8")).skills, "./host-skills/");
  assert.match(readFileSync(new URL("../cordis.patch.yml", here), "utf8"), /new URL\('host-skills\/', baseUrl\)/);
  assert.ok(existsSync(new URL("../cordis.patch.yml", here)));
});

test("one package, two hosts: a subpath each, and both peers optional", () => {
  assert.deepEqual(Object.keys(pkg.exports).sort(), [".", "./client", "./dsh", "./package.json", "./pi"]);
  assert.equal(pkg.exports["./dsh"].default, "./dist/hosts/dsh/plugin.js");
  assert.equal(pkg.exports["./pi"].default, "./dist/hosts/pi/extension.js");
  // Pi's docs/packages.md: its own packages go in peerDependencies with a "*"
  // range and are not bundled.
  assert.equal(pkg.peerDependencies["@earendil-works/pi-coding-agent"], "*");
  assert.equal(pkg.peerDependencies["typebox"], "*");
  for (const name of Object.keys(pkg.peerDependencies)) {
    assert.equal(pkg.peerDependenciesMeta[name]?.optional, true, name);
  }
  assert.equal(pkg.bundledDependencies, undefined);
});

test("the pi manifest points at the extension and the skills the hosts read from one folder", () => {
  assert.deepEqual(pkg.pi.extensions, ["./dist/hosts/pi/extension.js"]);
  assert.deepEqual(pkg.pi.skills, ["./host-skills"]);
  assert.ok(pkg.keywords.includes("pi-package"), "the gallery keys on this keyword");
  assert.ok(pkg.keywords.includes("dsh-plugin"), "the dsh catalogue keys on this one");
});

test("dist/index.js exports the runtime version", async () => {
  const mod = await import(new URL("../dist/index.js", here));
  assert.equal(mod.RUNTIME_VERSION, pkg.version);
});

test("the bundle patch contributes the runtime row alongside the MCP server and the skills", () => {
  // Compared line by line rather than with a regex built in a template literal:
  // `\s` inside one is not an escape and collapses to `s`, so the obvious
  // `new RegExp(\`^\\s*- id: …$\`)` silently matches nothing. Trailing carriage
  // returns are stripped because this file is CRLF in a Windows checkout.
  const lines = readFileSync(new URL("../cordis.patch.yml", here), "utf8")
    .split("\n")
    .map((line) => line.trim().replace(/\r$/, ""));

  for (const id of ["mcp-geml", "skill-geml", "gemworks"]) {
    assert.ok(lines.includes(`- id: ${id}`), `row ${id}`);
  }
  // The adapter module by path, not the package root and not a subpath:
  // Cordis needs a module whose namespace has `apply` (lib/index.js
  // isApplicable), the root is the host-agnostic library, and
  // dsh-client-modules finds the browser half (`dsh.client`) only for rows
  // named by a bare package name or a path — `gemworks/dsh` gave no tab.
  assert.ok(lines.includes("name: ./dist/hosts/dsh/plugin.js"), "the runtime row names the DSH adapter module by path");
  assert.ok(lines.includes("journalDir: !!js dshHomePath('gemworks')"), "the journal directory is deployment config, not a constant");
  assert.ok(lines.includes("onMissing: skip"), "a session with no statechart is left alone by default");
  assert.ok(!lines.some((l) => l.startsWith("statechart:")), "the workflow is resolved from the project, not pinned to one path");
});

test("one build, four names on npm: @geml/gemworks, and @geml/gemwork for the name typed without its last letter; gemworks and gemwork, so that what they installed keeps getting new versions", () => {
  const script = readFileSync(new URL("../scripts/publish.mjs", here), "utf8");
  assert.match(script, /const NAMES = \["@geml\/gemworks", "@geml\/gemwork", "gemworks", "gemwork"\];/);
  const workflow = readFileSync(new URL("../.github/workflows/publish.yml", here), "utf8");
  assert.match(workflow, /for name in @geml\/gemworks @geml\/gemwork gemworks gemwork; do/, "the Publish workflow publishes the same names");
  assert.match(workflow, /for name in @geml\/gemwork gemworks gemwork; do\s+npm pkg set name="\$name"/, "and packs each of them");
  assert.match(workflow, /pack\/geml-gemworks-\$VERSION\.tgz/, "the plugin branches unpack the tarball npm names after the scope");
  assert.match(script, /finally \{\s*writeFileSync\(file, original\);/, "the name is always put back");
  assert.equal(pkg.name, "@geml/gemworks");
  assert.equal(pkg.publishConfig?.access, "public", "a scoped name is private on its first publish unless told otherwise");
  const market = JSON.parse(readFileSync(new URL("../.claude-plugin/marketplace.json", here), "utf8"));
  assert.equal(market.plugins[0].source.package, pkg.name, "the marketplace installs the plugin from the package by its name");
  for (const f of ["../hooks/register.tsx", "../src/shell/board-app.ts"]) assert.doesNotMatch(readFileSync(new URL(f, here), "utf8"), /\$\.http\.fetch\b/, `${f} fetches nothing: the update command says whether there is a newer version`);
  assert.equal(pkg.scripts.release, "node scripts/publish.mjs");
  assert.deepEqual(pkg.bin, { gemworks: "dist/cli.js", gwx: "dist/cli.js" }, "two commands, the long and the short, whichever name installed it");
});

test("CI loads the hooks module in the newest Claude Code: validate and the engine's own tests, on every push and every Monday", () => {
  const workflow = readFileSync(new URL("../.github/workflows/engine.yml", here), "utf8");
  assert.match(workflow, /npm install --global @anthropic-ai\/claude-code@latest/, "the newest release, where a change in the plugin API shows first");
  assert.match(workflow, /- run: npm run build\s[\s\S]*- run: claude plugin validate \.\s+- run: claude plugin test \./, "built first: the module imports dist/");
  assert.match(workflow, /schedule:\s+- cron: "[^"]+"/, "and on a schedule, so a release shows within a week with nothing pushed");
  assert.match(workflow, /permissions:\s+contents: read/);
});

test("CI counts coverage: npm run coverage in a job of its own, failing below scripts/coverage.mjs's floors", () => {
  assert.equal(pkg.scripts.coverage, "node scripts/coverage.mjs");
  // As git checks them out: CRLF on a Windows checkout, LF elsewhere.
  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", here), "utf8").replace(/\r\n/g, "\n");
  assert.match(workflow, /\n {2}coverage:\n[\s\S]*- run: npm ci\s+- run: npm run coverage/, "a job of its own, from a clean install");
  const script = readFileSync(new URL("../scripts/coverage.mjs", here), "utf8").replace(/\r\n/g, "\n");
  assert.match(script, /"--check-coverage", "--lines", String\(LINES\), "--branches", String\(BRANCHES\)/, "the floors fail the run, not just the report");
  assert.match(script, /"--include", "src\/\*\*", "--exclude-after-remap"/, "counted against src/, through the source maps");
  assert.match(script, /finally \{\s+const rebuilt = build\(false\)/, "dist/ is built again without source maps, whatever the run did: a map left there would ship");
  assert.match(script, /function maps\(dir = dist\) \{\s+if \(!existsSync\(dir\)\) return \[\];/, "a fresh checkout, as CI's, has no dist/ to clear of maps yet");
});
