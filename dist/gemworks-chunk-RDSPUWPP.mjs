// src/core/layout.ts
var GEML_DIR = ".geml";
var WORKFLOWS_DIR = `${GEML_DIR}/workflows`;
var FLOW_FILE = "flow.geml";
var JOURNALS_DIR = `${GEML_DIR}/journals`;
var CONTEXT_DOC = `${GEML_DIR}/context.geml`;
var BACKLOG_DOC = `${GEML_DIR}/backlog.geml`;
var EXPORTS_DIR = `${GEML_DIR}/exports`;
var PROJECT_DOC = `${GEML_DIR}/project.geml`;
var ARTIFACTS_DOC = `${GEML_DIR}/artifacts.geml`;
var ARTIFACTS_DIR = `${GEML_DIR}/artifacts`;
var TOOLS_DOC = `${GEML_DIR}/tools.geml`;
var DEFAULT_CODEMAP_DIR = `${GEML_DIR}/codemap`;

// src/core/unit.ts
function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      re += glob[i + 2] === "/" ? "(?:.*/)?" : ".*";
      i += glob[i + 2] === "/" ? 2 : 1;
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}
var RESERVED_NAME = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;
var FORBIDDEN_CHAR = /[\x00-\x1f\x7f<>:"|?*\\]/;
function isSafeItemId(id) {
  if (id === "" || FORBIDDEN_CHAR.test(id)) return false;
  return id.split("/").every((seg) => seg !== "" && seg !== "." && seg !== ".." && !/[. ]$/.test(seg) && !RESERVED_NAME.test(seg.split(".")[0].trimEnd()));
}
var IGNORED_DIRS = /* @__PURE__ */ new Set([".geml", ".git", "node_modules"]);
function hiddenDir(glob, path) {
  const segs = path.split("/");
  const named = glob.split("/")[0] === GEML_DIR && !`${path}/`.startsWith(`${JOURNALS_DIR}/`);
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (!IGNORED_DIRS.has(seg)) continue;
    if (seg === GEML_DIR && i === 0 && named) continue;
    return seg;
  }
  return void 0;
}
var unsafe = (id) => ({ kind: "inactive", reason: `${JSON.stringify(id)} \xB7 not a safe work item id` });
function resolveItem(unit, f) {
  if (unit.kind === "branch") {
    if (!f.branch) return { kind: "inactive", reason: "not a git repository" };
    if (f.branch === "HEAD") return { kind: "inactive", reason: "detached HEAD \xB7 not tracked" };
    if (f.branch === f.defaultBranch) return { kind: "inactive", reason: `${f.branch} \xB7 not tracked (work items are branches)` };
    return isSafeItemId(f.branch) ? { kind: "item", id: f.branch } : unsafe(f.branch);
  }
  const file = f.lastFile?.replace(/\\/g, "/");
  const hidden = file === void 0 ? void 0 : hiddenDir(unit.glob, file);
  if (file && hidden !== void 0) return { kind: "inactive", reason: `${file} \xB7 under ${hidden}, not a work item` };
  if (file && globToRegExp(unit.glob).test(file)) {
    const id = file.replace(/\.[^./]+$/, "");
    return isSafeItemId(id) ? { kind: "item", id } : unsafe(id);
  }
  return { kind: "inactive", reason: `no work item yet: edit a file matching ${unit.glob}` };
}
function journalPathFor(itemId) {
  if (!isSafeItemId(itemId)) throw new Error(`work item id ${JSON.stringify(itemId)} cannot name a journal`);
  return `${JOURNALS_DIR}/${itemId}.geml`;
}

export {
  GEML_DIR,
  WORKFLOWS_DIR,
  FLOW_FILE,
  JOURNALS_DIR,
  CONTEXT_DOC,
  BACKLOG_DOC,
  EXPORTS_DIR,
  PROJECT_DOC,
  ARTIFACTS_DOC,
  TOOLS_DOC,
  globToRegExp,
  isSafeItemId,
  IGNORED_DIRS,
  hiddenDir,
  resolveItem,
  journalPathFor
};
