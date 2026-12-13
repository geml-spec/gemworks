import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (f) => readFileSync(join(ROOT, f), "utf8").replace(/\r\n/g, "\n");

// Anthropic's plugin directory lets a hook pass `$` only to a function declared at the top of the same file, so the
// hooks module is one file: what was act.tsx, rows.tsx, critique.tsx, manual.tsx, artifacts.tsx and outward.tsx is in
// register.tsx, and each atom is declared once.
test("the hooks module is one file, and it declares each atom once", () => {
  const modules = readdirSync(join(ROOT, "hooks")).filter((n) => /\.(?:tsx?|jsx?|mjs)$/.test(n) && !n.endsWith(".d.ts"));
  assert.deepEqual(modules, ["register.tsx"]);
  const atoms = read("hooks/register.tsx").split("\n").map((l) => /^const (\w+Atom) = atom\(/.exec(l)?.[1]).filter(Boolean);
  assert.ok(atoms.length > 0);
  assert.deepEqual(atoms.filter((a, i) => atoms.indexOf(a) !== i), []);
});

// Anthropic's plugin directory holds a version for a reviewer when a file other than an image or a font reaches
// 256 KiB, or when the plugin passes 512 files. The package's files, as package.json's files[] and npm name them.
// hooks/register.tsx alone passes it, and the directory refuses the version for that until an appeal ("Keep scripts
// and documents under that size"): the module cannot be split (above), nor hand $ to another file, and it stays under
// the directory's 5 MiB.
test("every file the package ships but the hooks module is under 256 KiB, and the package under 512 files", () => {
  const pkg = JSON.parse(read("package.json"));
  const files = [];
  const walk = (rel) => {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) return;
    if (statSync(abs).isDirectory()) { for (const f of readdirSync(abs)) if (f !== "node_modules" && f !== ".DS_Store") walk(`${rel}/${f}`); }
    else files.push(rel);
  };
  for (const f of [...pkg.files, "package.json", "README.md", "README.zh.md"]) walk(f);
  // The coverage build (scripts/coverage.mjs) writes source maps beside dist/'s files for the run, and removes them after.
  if (process.env["GEMWORKS_COVERAGE"] === "1") files.splice(0, files.length, ...files.filter((f) => !f.endsWith(".map")));
  assert.ok(files.includes("dist/gemworks.mjs"), "dist/ is built (npm run build) before this runs");
  const IMAGE_OR_FONT = /\.(png|jpe?g|gif|webp|svg|woff2?|ttf|otf)$/i;
  const over = files.filter((f) => f !== "hooks/register.tsx" && !IMAGE_OR_FONT.test(f) && statSync(join(ROOT, f)).size >= 256 * 1024);
  assert.deepEqual(over, [], "split them: scripts/bundle.mjs for the bundle; the hooks module is the one file that may not be split");
  assert.ok(statSync(join(ROOT, "hooks/register.tsx")).size < 1024 * 1024, "the hooks module under 1 MiB");
  assert.ok(files.length <= 512, `${files.length} files`);
});

// The directory reads a hook as passing its own event on only when no variable anywhere in the file is spelled like
// the hook's parameters (`$`, `e`, `next`); parameters of other functions may be.
test("no variable in the hooks module is named $, e or next", () => {
  const found = read("hooks/register.tsx").split("\n").flatMap((l, i) => /\b(?:const|let|var)\s+(?:\$|e|next)\b(?!\s*:\s*\w+\s*\)\s*=>)/.test(l) ? [`${i + 1}: ${l.trim()}`] : []);
  assert.deepEqual(found, []);
});

// Nor like the function that registers hooks or the names JSX compiles to: a variable called `on` beside the
// registrations reads to the directory as the registration function used as a value, one called `h` or `Fragment`
// as JSX's own. Destructured names count too.
test("no variable in the hooks module is named on, h or Fragment", () => {
  const single = /\b(?:const|let|var)\s+(?:on|h|Fragment)\b/;
  const destructured = /\b(?:const|let|var)\s+[[{](?:[^=]*?,)?\s*(?:on|h|Fragment)\s*[,\]}=]/;
  const found = read("hooks/register.tsx").split("\n").flatMap((l, i) => single.test(l) || destructured.test(l) ? [`${i + 1}: ${l.trim()}`] : []);
  assert.deepEqual(found, []);
});
