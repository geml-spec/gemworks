import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (f) => readFileSync(join(ROOT, f), "utf8").replace(/\r\n/g, "\n");

// Anthropic's plugin directory lets a hook pass `$` only to a function declared at the top of the same file, so the
// hooks module is one file: what was act.tsx, rows.tsx, critique.tsx, manual.tsx, artifacts.tsx and outward.tsx is in
// register.tsx, and each atom is declared once. The board's logic, which every host runs, is in dist/shell/board-app.js:
// it takes a BoardHost the module makes of its engine, each call a closure over $ (hostOf), never $ itself, and keeps
// its values in slots (src/shell/board-state.ts), each read and written through the module's atom of its key.
test("the hooks module is one file, and it declares each atom once", () => {
  const modules = readdirSync(join(ROOT, "hooks")).filter((n) => /\.(?:tsx?|jsx?|mjs)$/.test(n) && !n.endsWith(".d.ts"));
  assert.deepEqual(modules, ["register.tsx"]);
  const atoms = read("hooks/register.tsx").split("\n").map((l) => /^const (\w+Atom) = atom\(/.exec(l)?.[1]).filter(Boolean);
  assert.ok(atoms.length > 0);
  assert.deepEqual(atoms.filter((a, i) => atoms.indexOf(a) !== i), []);
});

test("each slot of the board's logic is the hooks module's atom of its key, read and written through it", () => {
  const module = read("hooks/register.tsx");
  const atomKeys = [...module.matchAll(/^const \w+Atom = atom\(\{ plugin: 'gemworks', key: '(\w+)' \}/gm)].map((m) => m[1]);
  const slotKeys = [...read("src/shell/board-state.ts").matchAll(/^export const \w+Slot = slot\('(\w+)'/gm)].map((m) => m[1]);
  assert.ok(slotKeys.length > 100, `${slotKeys.length} slots: the pattern no longer finds them`);
  assert.deepEqual(slotKeys.filter((k, i) => slotKeys.indexOf(k) !== i), [], "one slot per key");
  assert.deepEqual(slotKeys.filter((k) => !atomKeys.includes(k)), [], "every slot has its atom");
  const cases = (fn) => [...module.slice(module.indexOf(`async function ${fn}<T>`)).split("\n}\n")[0].matchAll(/^\s+case '(\w+)':/gm)].map((m) => m[1]);
  for (const fn of ["readSlot", "updateSlot"]) assert.deepEqual(cases(fn).sort(), [...slotKeys].sort(), `${fn} reads every slot through its atom`);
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

// The code of a source with its comments and the text of its strings blanked to spaces, lines kept: a template
// literal keeps the code inside ${…}.
function codeOnly(src) {
  let out = "";
  const stack = []; // "`" for a template's text, "{" for a brace inside ${…}
  for (let i = 0; i < src.length; i++) {
    const c = src[i], next = src[i + 1];
    const blank = (from, to) => { for (let k = from; k < to; k++) out += src[k] === "\n" ? "\n" : " "; i = to - 1; };
    if (stack.at(-1) === "`") {
      if (c === "\\") { blank(i, i + 2); continue; }
      if (c === "`") { stack.pop(); out += c; continue; }
      if (c === "$" && next === "{") { stack.push("{"); out += "${"; i++; continue; }
      out += c === "\n" ? "\n" : " ";
      continue;
    }
    if (c === "/" && next === "/") { const end = src.indexOf("\n", i); blank(i, end === -1 ? src.length : end); continue; }
    if (c === "/" && next === "*") { const end = src.indexOf("*/", i + 2); blank(i, end === -1 ? src.length : end + 2); continue; }
    if (c === "'" || c === '"') {
      let k = i + 1;
      while (k < src.length && src[k] !== c && src[k] !== "\n") k += src[k] === "\\" ? 2 : 1;
      out += c; blank(i + 1, k); out += src[k] ?? ""; i = k;
      continue;
    }
    if (c === "`") { stack.push("`"); out += c; continue; }
    if (c === "{" && stack.length > 0) stack.push("{");
    if (c === "}" && stack.at(-1) === "{") stack.pop();
    out += c;
  }
  return out;
}

// The directory reads a hook, a .catch handler or a function that receives $ or on by its name, file-wide: the name
// anywhere but where it is declared, called or handed on whole (as an object key, a local, a property, a cast,
// `typeof`, `if (name)`) makes it refuse the module. `register` is the module's own export, named by the engine.
test("a function that receives $ or on is named only where it is declared, called or handed on whole", () => {
  const code = codeOnly(read("hooks/register.tsx"));
  const names = new Set([
    ...[...code.matchAll(/^(?:async\s+)?function\s+(\w+)\s*\(\s*(?:\$(?![\w$])|on\b)/gm)].map((m) => m[1]),
    ...[...code.matchAll(/^const\s+(\w+)\s*(?::[^=]+)?=\s*(?:async\s*)?\(\s*(?:\$(?![\w$])|on\b)/gm)].map((m) => m[1]),
    ...[...code.matchAll(/\.catch\(\s*([A-Za-z_]\w*)\s*\)/g)].map((m) => m[1]),
  ]);
  names.delete("register");
  assert.ok(names.size > 50, `${names.size} names: the patterns above no longer find the module's functions`);
  const found = [];
  code.split("\n").forEach((line, n) => {
    for (const name of names) {
      for (const m of line.matchAll(new RegExp(`(?<![\\w$])${name}(?![\\w$])`, "g"))) {
        const before = line.slice(0, m.index), after = line.slice(m.index + name.length);
        const called = /^\s*\(/.test(after) && !/\.\s*$/.test(before);
        const declared = /\b(?:function|const)\s+$/.test(before);
        const whole = /[(,]\s*$/.test(before) && /^\s*[,)]/.test(after);
        const engine = /\$\.\w+\.$/.test(before) && /^\s*\(/.test(after);
        if (!called && !declared && !whole && !engine) found.push(`${n + 1}: ${name} in ${line.trim().slice(0, 90)}`);
      }
    }
  });
  assert.deepEqual(found, []);
});
