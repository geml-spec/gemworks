import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { OTHER_HOSTS, PACKAGE_FIELDS, plainPackage, pluginBranch } from "../../scripts/plugin-branch.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** Every file under `dir`, relative, with `/` between folders. */
function filesOf(dir, rel = "") {
  return readdirSync(join(dir, rel), { withFileTypes: true }).flatMap((e) => {
    const path = rel === "" ? e.name : `${rel}/${e.name}`;
    return e.isDirectory() ? filesOf(dir, path) : [path];
  });
}

test("package.json on the plugin branch keeps only the fields the directory accepts", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const plain = plainPackage(pkg);
  assert.deepEqual(Object.keys(plain).filter((k) => !PACKAGE_FIELDS.includes(k)), []);
  assert.equal(plain.version, pkg.version, "the bridge reads its version from it");
  assert.equal(plain.type, "module", "dist/ is ES modules");
  for (const gone of ["bin", "scripts", "dependencies", "devDependencies", "exports", "files"]) assert.equal(plain[gone], undefined, gone);
});

test("the plugin branch is the packed plugin without the other hosts' files, with the bundle's sources", { timeout: 120_000 }, () => {
  const tmp = mkdtempSync(join(tmpdir(), "gemworks-plugin-branch-"));
  try {
    // The tree the Publish workflow makes: the package as npm packs it, then cut.
    const tgz = execFileSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", tmp], { cwd: root, encoding: "utf8", shell: process.platform === "win32" }).trim().split(/\r?\n/).pop();
    // tar on Windows reads `C:` in a path as a remote host: give it names relative to the folder it runs in.
    execFileSync("tar", ["-xzf", tgz], { cwd: tmp });
    const dir = join(tmp, "package");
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
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
