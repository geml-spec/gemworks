// The board as a web page: the shared board's rows (board.ts BoardRow), its header, its tabs and its dialogs drawn in
// HTML, for a host that shows a web view beside its conversation and speaks the MCP Apps bridge (SEP-1865) — Antigravity's
// side pane today, any such host tomorrow. The rows are the ones Claude Code's pane draws (board-app.ts boardView); this
// page is only another drawing of them, as hooks/register.tsx drawRow is Claude Code's.
//
// It speaks the bridge by hand over postMessage (`ui/initialize`, `tools/call`, `ui/message`, `ui/update-model-context`,
// `ui/open-link`): no SDK, no network (the host's CSP blocks it anyway). It asks the server for the board (`board`) every
// few seconds while it is shown and on every press (`board_act`), and draws what comes back: the rows, a dialog over
// them while one is open, the server's toasts, a question the board puts to the person, and the words a press hands on —
// said in the conversation as the person's message, or given to the model with their next one. Every word is put in
// with textContent and every picture as an <img> of a data: URL, never as markup: nothing in the record runs here.
//
// Pure: a string, served as the app's resource (hosts/mcp-app.ts), with the press token put in where it is served.

/** The page's address and the type an MCP Apps host draws as an app. */
export const BOARD_URI = "ui://gemworks/board.html";
export const BOARD_MIME = "text/html;profile=mcp-app";
/** The tools the page asks: the board, and a press (or an answer, or a dialog closed) on it. */
export const BOARD_TOOL = "board";
export const BOARD_ACT_TOOL = "board_act";

/** Why the model's call of one of the page's own tools is refused; undefined for any other tool. */
export function pageToolRefusal(name: unknown): string | undefined {
  return name === BOARD_TOOL || name === BOARD_ACT_TOOL ? `gemworks: ${name} is the Gemworks board page's own tool; only the person presses on the board.` : undefined;
}
/** Where the press token goes in the page. */
export const TOKEN_MARK = "__GEMWORKS_TOKEN__";

/** The page, with `token` as the one a press must carry (the server's own, never shown to the model). */
export function boardPage(token: string): string {
  return BOARD_HTML.split(TOKEN_MARK).join(token.replace(/[^A-Za-z0-9]/g, ""));
}

const BOARD_HTML = String.raw`<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gemworks</title>
<style>
  :root {
    --color-background-primary:#070708; --color-background-secondary:#131317; --color-background-tertiary:rgb(255 255 255 / 0.075);
    --color-text-primary:#ffffff; --color-text-secondary:#bcbdc6; --color-text-tertiary:#87888f; --color-text-success:#7aae66; --color-text-warning:#f3c949; --color-text-danger:#de5555; --color-text-info:#6a9fcb;
    --color-border-primary:rgb(255 255 255 / 0.08); --color-ring-primary:#2f71e3;
    --font-sans:system-ui,-apple-system,"Segoe UI",Roboto,"Microsoft YaHei",sans-serif;
    --gw-red:#ef3b3f; --gw-shade:rgb(138 137 134 / 0.10); --gw-selected:rgb(42 111 219 / 0.14); --gw-accent:#2a6fdb;
    color-scheme: dark;
  }
  :root[data-theme="light"] {
    --color-background-primary:#ffffff; --color-background-secondary:#f5f5f7; --color-background-tertiary:rgb(0 0 0 / 0.05);
    --color-text-primary:#1f1f1f; --color-text-secondary:#444650; --color-text-tertiary:#73747c; --color-text-success:#3f7a2a; --color-text-warning:#8a6a00; --color-text-danger:#c62828; --color-text-info:#2f6aa8;
    --color-border-primary:rgb(0 0 0 / 0.1); --gw-red:#d62d31;
    color-scheme: light;
  }
  html, body { margin:0; height:100%; background:var(--color-background-primary); color:var(--color-text-primary); font-family:var(--font-sans); }
  #app { height:100%; overflow:auto; box-sizing:border-box; padding:10px 12px 56px; font-size:13px; line-height:1.45; }
  button { font:inherit; color:inherit; }
  .top { position:sticky; top:-10px; margin:-10px -12px 0; padding:10px 12px 0; background:var(--color-background-primary); z-index:2; }
  .head { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
  .head .brand { font-weight:700; color:var(--gw-red); }
  .head .ver { color:var(--color-text-tertiary); font-size:11px; }
  .head .grow { flex:1; }
  .head .item { width:100%; color:var(--color-text-secondary); font-size:12px; overflow-wrap:anywhere; }
  .head .item b { color:var(--color-text-primary); font-weight:600; }
  .head .item .stage { color:var(--gw-red); }
  .band { border:1px solid var(--color-border-primary); border-radius:8px; padding:6px 9px; margin:6px 0 4px; background:var(--color-background-secondary); }
  .band .line { display:flex; gap:6px; align-items:baseline; flex-wrap:wrap; }
  .band .verb { color:var(--color-text-tertiary); white-space:nowrap; }
  .band .what { font-weight:600; overflow-wrap:anywhere; }
  .band .q { color:var(--color-text-info); overflow-wrap:anywhere; white-space:pre-wrap; }
  .hair { border:0; border-top:1px solid var(--color-border-primary); margin:6px 0; }
  .tabs { display:flex; flex-wrap:wrap; gap:2px 12px; }
  .tab { background:none; border:0; padding:2px 0; cursor:pointer; color:var(--color-text-tertiary); }
  .tab.on { color:var(--color-text-primary); font-weight:600; border-bottom:2px solid var(--gw-red); }
  .plain { background:none; border:0; padding:0; cursor:pointer; color:inherit; text-align:left; }
  .plain:hover { text-decoration:underline; }
  .dim, .plain.dim { color:var(--color-text-tertiary); }
  .btn { font-size:12px; border-radius:6px; padding:2px 10px; cursor:pointer; border:1px solid var(--color-border-primary); background:var(--color-background-tertiary); color:var(--color-text-primary); white-space:nowrap; }
  .btn.primary { background:var(--color-ring-primary); border-color:var(--color-ring-primary); color:#fff; }
  .btn:hover { filter:brightness(1.15); }
  .btn:disabled, .plain:disabled { opacity:.5; cursor:default; }
  .row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin:2px 0; }
  .row > .grow { flex:1; min-width:0; }
  .wrap { overflow-wrap:anywhere; white-space:pre-wrap; }
  .t-dim { color:var(--color-text-tertiary); } .t-success { color:var(--color-text-success); } .t-warning { color:var(--color-text-warning); }
  .t-error { color:var(--color-text-danger); } .t-brand, .t-mark { color:var(--gw-red); }
  .section { display:flex; align-items:center; gap:6px; margin:12px 0 4px; flex-wrap:wrap; }
  .section .name { font-weight:600; color:var(--color-text-secondary); }
  .section.tucked .name { color:var(--color-text-primary); font-size:14px; }
  .card { border:1px solid var(--color-border-primary); border-radius:8px; padding:7px 9px; margin:6px 0; background:var(--color-background-secondary); }
  .card .top { display:flex; gap:6px; align-items:baseline; }
  .card .title { font-weight:600; overflow-wrap:anywhere; flex:1; }
  .icon { display:inline-flex; width:16px; height:16px; border-radius:50%; align-items:center; justify-content:center; font-size:11px; font-weight:700; border:1.5px solid currentColor; flex:none; }
  .list { border:1px solid var(--color-border-primary); border-radius:8px; padding:2px 8px; margin:4px 0; }
  .list > .entry + .entry { border-top:1px solid var(--color-border-primary); }
  .entry { padding:4px 0; }
  .entry.current { background:var(--gw-selected); margin:0 -8px; padding:4px 8px; }
  .work { padding:6px 4px; border-bottom:1px solid var(--color-border-primary); }
  .cells { display:flex; flex-wrap:wrap; gap:2px 8px; font-size:12px; }
  .cell-met { color:var(--color-text-success); } .cell-here { color:var(--gw-red); font-weight:600; } .cell-ahead { color:var(--color-text-tertiary); } .cell-skipped { color:var(--color-text-warning); }
  .block { border-left:3px solid rgb(138 137 134 / .35); padding:4px 0 4px 10px; margin:6px 0; }
  .block.here { border-left-color:var(--gw-accent); background:var(--gw-selected); }
  .block.final { border-left-style:dashed; }
  .block.critique { border-left:2px solid #c08a1e; margin-left:10px; }
  .chip { font-size:11px; padding:0 6px; border-radius:4px; white-space:nowrap; }
  .chip.fact { color:var(--color-text-success); background:rgb(58 154 74 / .14); }
  .chip.you { color:var(--gw-accent); background:var(--gw-selected); }
  .chip.model { color:var(--color-text-tertiary); background:var(--gw-shade); }
  .finding { margin:4px 0 6px; }
  .finding > .plain { display:block; width:100%; }
  .opt { border:0; background:none; cursor:pointer; padding:0 6px; color:var(--color-text-tertiary); }
  .opt.on { background:var(--color-text-primary); color:var(--color-background-primary); font-weight:600; border-radius:3px; }
  .menu { border:1px solid var(--color-border-primary); border-radius:6px; margin:2px 0 4px 32px; padding:3px 8px; display:inline-flex; flex-direction:column; gap:2px; min-width:120px; }
  .menu .danger { color:var(--color-text-danger); }
  .prose { background:var(--gw-shade); margin:2px 0 6px 32px; padding:6px 8px; border-radius:4px; white-space:pre-wrap; overflow-wrap:anywhere; }
  .turn { display:flex; gap:8px; align-items:flex-start; padding:2px 4px; border-radius:4px; }
  .turn.on { background:var(--gw-selected); }
  .turn .at { color:var(--color-text-tertiary); white-space:nowrap; }
  .panel { border:1px solid var(--color-border-primary); background:var(--gw-shade); border-radius:8px; padding:6px 9px; display:flex; gap:8px; align-items:center; margin:4px 0; }
  .facts { display:grid; grid-template-columns:max-content 1fr; gap:2px 12px; margin:2px 0; }
  .facts .k { color:var(--color-text-tertiary); }
  .label { font-size:11px; font-weight:600; color:var(--color-text-tertiary); margin:10px 0 2px; }
  .choice { display:flex; gap:8px; align-items:flex-start; cursor:pointer; padding:2px 0; }
  .choice .mark { width:16px; flex:none; text-align:center; color:var(--color-text-tertiary); }
  .choice.on .mark { color:var(--gw-accent); }
  .choice .note { font-size:12px; color:var(--color-text-tertiary); }
  .tools { display:grid; grid-template-columns:minmax(80px,max-content) 1fr max-content; gap:1px 10px; align-items:baseline; }
  .tools .use { color:var(--color-text-tertiary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  input[type=text], select { font:inherit; font-size:12px; color:inherit; background:var(--color-background-secondary); border:1px solid var(--color-border-primary); border-radius:6px; padding:3px 8px; width:100%; box-sizing:border-box; }
  img.pic { max-width:100%; height:auto; display:block; margin:4px 0; }
  .over { font-size:13px; line-height:1.45; position:fixed; inset:0; background:rgb(0 0 0 / .45); display:flex; align-items:flex-start; justify-content:center; padding:24px 10px; z-index:5; }
  .dialog { background:var(--color-background-primary); border:1px solid var(--color-border-primary); border-radius:10px; width:100%; max-height:calc(100% - 48px); overflow:auto; padding:10px 12px 14px; box-sizing:border-box; }
  .dialog .bar { display:flex; align-items:center; gap:8px; margin-bottom:6px; }
  .dialog .bar b { flex:1; }
  .ask .opts { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
  #toasts { position:fixed; left:10px; right:10px; bottom:10px; display:flex; flex-direction:column; gap:6px; z-index:9; pointer-events:none; }
  .toast { background:var(--color-background-secondary); border:1px solid var(--color-border-primary); border-radius:8px; padding:6px 10px; font-size:12px; box-shadow:0 2px 8px rgb(0 0 0 / .3); overflow-wrap:anywhere; }
  .stale { color:var(--color-text-warning); margin:12px 0; }
</style></head>
<body>
<div id="app"></div>
<div id="toasts"></div>
<script>
(function () {
  "use strict";
  var TOKEN = "${TOKEN_MARK}";
  var BOARD = "board", ACT = "board_act";
  var POLL_MS = 3000;
  var app = document.getElementById("app");
  var toasts = document.getElementById("toasts");
  var pending = new Map();
  var nextId = 1;
  var caps = {};
  // The host's own name from the handshake: a file opens in Antigravity's file view only there.
  var hostName = "";
  var locale = "";
  var view = null;
  var drawn = "";
  var busy = false;
  var searchTimer = 0;

  function post(msg) { window.parent.postMessage(msg, "*"); }
  function request(method, params, ms) {
    var id = nextId++;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { pending.delete(id); reject(new Error("timeout")); }, ms || 15000);
      pending.set(id, { resolve: resolve, reject: reject, timer: timer });
      post({ jsonrpc: "2.0", id: id, method: method, params: params });
    });
  }
  window.addEventListener("message", function (e) {
    if (e.source !== window.parent) return;
    var m = e.data;
    if (m === null || typeof m !== "object" || m.jsonrpc !== "2.0") return;
    if (m.id !== undefined && m.method === undefined) {
      var p = pending.get(m.id);
      if (p === undefined) return;
      pending.delete(m.id);
      clearTimeout(p.timer);
      if (m.error !== undefined) p.reject(m.error); else p.resolve(m.result);
      return;
    }
    if (typeof m.method !== "string") return;
    if (m.id !== undefined) {
      if (m.method === "ping" || m.method === "ui/resource-teardown") post({ jsonrpc: "2.0", id: m.id, result: {} });
      else post({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "method not found" } });
      return;
    }
    if (m.method === "ui/notifications/tool-result" && m.params) take(m.params.structuredContent);
    else if (m.method === "ui/notifications/host-context-changed" && m.params) context(m.params);
  });

  function context(ctx) {
    if (ctx.theme === "light" || ctx.theme === "dark") document.documentElement.setAttribute("data-theme", ctx.theme);
    var vars = ctx.styles && ctx.styles.variables;
    if (vars && typeof vars === "object") {
      Object.keys(vars).forEach(function (k) {
        if (/^--[A-Za-z0-9-]+$/.test(k) && typeof vars[k] === "string") document.documentElement.style.setProperty(k, vars[k]);
      });
    }
    if (typeof ctx.locale === "string") locale = ctx.locale;
  }

  // ---- talking to the server and the host ----
  function room() {
    var w = app.clientWidth || 380;
    return { columns: Math.max(30, Math.floor((w - 24) / 7)), rows: Math.max(20, Math.floor((app.clientHeight || 600) / 19)) };
  }
  function args(extra) {
    var r = room();
    var a = { token: TOKEN, columns: r.columns, rows: r.rows };
    if (locale) a.locale = locale;
    Object.keys(extra || {}).forEach(function (k) { a[k] = extra[k]; });
    return a;
  }
  function call(name, extra) {
    return request("tools/call", { name: name, arguments: args(extra) }, name === ACT ? 120000 : 20000).then(function (r) {
      if (r && r.structuredContent && r.structuredContent.stale) { stale(textOf(r)); return; }
      if (r && !r.isError) take(r.structuredContent);
      else if (r && r.isError) toast(textOf(r) || "gemworks");
    });
  }
  function textOf(r) { return (r && Array.isArray(r.content) && r.content[0] && typeof r.content[0].text === "string") ? r.content[0].text : ""; }
  function press(action) {
    if (busy || !action) return;
    busy = true;
    call(ACT, { action: action }).catch(function (e) { toast("gemworks：" + (e && e.message ? e.message : String(e))); }).then(function () { busy = false; });
  }
  function answer(id, text) {
    call(ACT, { answer: { id: id, text: text } }).catch(function () {});
  }
  function typed(field, value, target) {
    var input = { field: field, value: value };
    if (target) input.target = target;
    call(ACT, { input: input }).catch(function () {});
  }
  function say(t) {
    var as = function (content) { return request("ui/message", { role: "user", content: content }, 15000); };
    return as([{ type: "text", text: t }]).catch(function (e) {
      if (e && typeof e.message === "string" && /format|invalid|param/i.test(e.message)) return as({ type: "text", text: t });
      throw e;
    });
  }
  function draft(t) {
    return request("ui/update-model-context", { content: [{ type: "text", text: t }] }, 15000);
  }
  function tell(list) {
    (list || []).forEach(function (x) {
      if (!x || typeof x.text !== "string") return;
      var p = x.as === "draft" ? draft(x.text) : say(x.text);
      p.catch(function (e) { toast("gemworks：" + (e && e.message ? e.message : x.text)); });
    });
  }
  function openLink(href, label) {
    var fail = function () { toast("gemworks：" + (label || href)); };
    if (/^https?:\/\//i.test(href)) {
      if (!caps.openLinks) return fail();
      request("ui/open-link", { url: href }).catch(fail);
      return;
    }
    var uri = /^file:\/\//i.test(href) ? href : fileUri(href);
    if (!uri) return fail();
    if (/antigravity/i.test(hostName)) {
      request("com.google.antigravity/toggle-aux-pane", { tabType: "fileView", uri: uri }).then(function (r) { if (r && r.isError) fail(); }, fail);
      return;
    }
    // Any other host: its own way to open a link, given the file's address, and only a local document's: no host or
    // network share in it, nothing a click would run.
    if (!caps.openLinks || !localDocument(uri)) return fail();
    request("ui/open-link", { url: uri }).then(function (r) { if (r && r.isError) fail(); }, fail);
  }
  // A file: URL a host may be handed to open: on this machine (file:/// with no host, no //share after it), and not a
  // program, a script or a shortcut.
  function localDocument(uri) {
    if (!/^file:\/\/\/(?!\/)/i.test(uri)) return false;
    var name = decodeURIComponent(uri.split(/[?#]/)[0]).toLowerCase();
    return !/\.(exe|com|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|lnk|url|hta|cpl|reg|jar|app|sh|command|desktop)$/.test(name);
  }
  // A bare path as a file: URL, each segment encoded and a drive's colon kept: C:\a b\x.md → file:///C:/a%20b/x.md.
  function fileUri(p) {
    if (typeof p !== "string" || p === "") return "";
    var s = p.replace(/\\/g, "/");
    if (/^[A-Za-z]:\//.test(s)) s = "/" + s;
    if (s.charAt(0) !== "/") return "";
    return "file://" + s.split("/").map(encodeURIComponent).join("/").replace(/^\/([A-Za-z])%3A/, "/$1:");
  }
  function toast(t) {
    var n = el("div", "toast", t);
    toasts.appendChild(n);
    setTimeout(function () { n.remove(); }, 4000);
  }
  function stale(t) {
    app.textContent = "";
    app.appendChild(el("div", "stale", t || "gemworks"));
  }

  function take(data) {
    if (data === null || typeof data !== "object" || !Array.isArray(data.rows)) return;
    (data.toasts || []).forEach(toast);
    tell(data.told);
    var key = JSON.stringify(Object.assign({}, data, { toasts: [], told: [] }));
    view = data;
    if (key === drawn) return;
    drawn = key;
    draw();
  }

  // ---- drawing ----
  function el(tag, cls, t) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (t !== undefined && t !== null) n.textContent = String(t);
    return n;
  }
  function tone(t) { return t && t !== "normal" ? "t-" + t : ""; }
  function btn(p, cls) {
    var b = el("button", cls || ("btn" + (p.primary ? " primary" : "")), p.label);
    if (p.tone === "danger") b.classList.add("t-error");
    if (p.tone === "quiet") b.classList.add("dim");
    b.addEventListener("click", function (e) { e.stopPropagation(); press(p.action); });
    return b;
  }
  function plain(label, action, cls) {
    var b = el("button", "plain" + (cls ? " " + cls : ""), label);
    if (action) b.addEventListener("click", function (e) { e.stopPropagation(); press(action); }); else b.disabled = true;
    return b;
  }
  function link(href, label) {
    var a = el("button", "plain t-brand", label);
    a.title = href;
    a.addEventListener("click", function (e) { e.stopPropagation(); openLink(href, label); });
    return a;
  }
  function pic(svg, alt, width) {
    var img = el("img", "pic");
    img.alt = alt || "";
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    if (width) img.style.maxWidth = width + "px";
    return img;
  }
  var GLYPH = { go: "›", fold: "▸", unfold: "▾", spread: "▾", gather: "▴", box: "☐", boxon: "☑", radio: "○", radioon: "●", plus: "+", delete: "×", locate: "⌖", split: "⑂", capture: "⌗", board: "▦", done: "✓", waits: "…", start: "▶", refused: "⛔", move: "→", evidence: "✎", artifact: "◆", share: "⇪", settings: "⚙", upgrade: "⇧", about: "ⓘ" };
  var ICON = { ask: "?", done: "✓", warn: "!" };
  var ICON_TONE = { ask: "t-warning", done: "t-success", warn: "t-error" };
  var CELL = { met: "✓", here: "●", ahead: "○", skipped: "⚠" };
  function glyph(g) { return GLYPH[g] || "•"; }

  var shownTab = "";
  function draw() {
    var v = view;
    // The header and the tabs stay at the top while the tab's rows scroll under them; another tab starts at its top.
    var scrolled = v.tab === shownTab ? app.scrollTop : 0;
    shownTab = v.tab;
    app.textContent = "";
    var top = el("div", "top");
    var head = el("div", "head");
    head.appendChild(el("span", "brand", "Gemworks"));
    head.appendChild(el("span", "ver", v.version || (v.head && v.head.version) || ""));
    head.appendChild(el("span", "grow"));
    ((v.head && v.head.dialogs) || []).forEach(function (d) { head.appendChild(plain(d.label, d.action, "dim")); });
    if (v.head && (v.head.name || v.head.reason)) {
      var item = el("div", "item");
      if (v.head.name) {
        item.appendChild(el("b", "", v.head.name));
        if (v.head.stage) { item.appendChild(document.createTextNode(" · ")); item.appendChild(el("span", "stage", v.head.stage)); }
        if (v.head.flow) item.appendChild(document.createTextNode(" · " + v.head.flow));
      } else item.textContent = v.head.reason;
      head.appendChild(item);
    }
    top.appendChild(head);
    if (v.band) top.appendChild(band(v.band));
    top.appendChild(el("hr", "hair"));
    var tabs = el("div", "tabs");
    (v.tabs || []).forEach(function (t) {
      var b = el("button", "tab" + (t.active ? " on" : ""), t.label);
      b.addEventListener("click", function () { press(t.action); });
      tabs.appendChild(b);
    });
    top.appendChild(tabs);
    top.appendChild(el("hr", "hair"));
    app.appendChild(top);
    rows(app, v.rows || []);
    app.scrollTop = scrolled;
    var over = document.getElementById("over");
    if (over) over.remove();
    if (v.dialog) overlay(v.dialog.title, function (box) { rows(box, v.dialog.rows || []); }, function () { call(ACT, { close: "dialog" }); });
    if (v.asking) asking(v.asking);
  }

  // The band's line, as Claude Code draws it above the prompt: what it does with the one thing, the thing, the dim words
  // after it, a question in place of them when it asks one; its options, the rest waiting, and what grew.
  function band(b) {
    var n = el("div", "band");
    var line = el("div", "line");
    if (b.question) line.appendChild(el("span", "q", b.question));
    else {
      if (b.view.verb) line.appendChild(el("span", "verb", b.view.verb));
      var what = el("span", "what " + tone(b.view.tone), b.view.title);
      what.title = b.view.detail || b.view.title;
      line.appendChild(what);
      if (b.view.note) line.appendChild(el("span", "dim wrap", b.view.note));
    }
    n.appendChild(line);
    var presses = el("div", "row");
    (b.options || []).forEach(function (o) { presses.appendChild(btn(o)); });
    [b.critiqued, b.learned, b.proposed].forEach(function (x) { if (x) presses.appendChild(plain(x.label, x.action, "t-warning")); });
    (b.tail || []).filter(function (x) { return x.key !== "board"; }).forEach(function (x) { presses.appendChild(plain(x.label, x.action, "dim")); });
    if (presses.childNodes.length > 0) n.appendChild(presses);
    return n;
  }

  function overlay(title, fill, close) {
    var over = el("div", "over");
    over.id = "over";
    var box = el("div", "dialog");
    var bar = el("div", "bar");
    bar.appendChild(el("b", "", title));
    var x = el("button", "plain dim", "×");
    x.addEventListener("click", close);
    bar.appendChild(x);
    box.appendChild(bar);
    fill(box);
    over.appendChild(box);
    over.addEventListener("click", function (e) { if (e.target === over) close(); });
    document.body.appendChild(over);
  }

  function asking(a) {
    overlay(a.header || "Gemworks", function (box) {
      var q = el("div", "wrap ask", a.question);
      box.appendChild(q);
      var opts = el("div", "opts");
      (a.options || []).forEach(function (o, i) {
        var b = el("button", "btn" + (i === 0 ? " primary" : ""), o);
        b.addEventListener("click", function () { answer(a.id, o); });
        opts.appendChild(b);
      });
      box.appendChild(opts);
    }, function () { answer(a.id, null); });
  }

  function rows(into, list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      try {
        if (r.kind === "entry") {
          var box = el("div", "list");
          while (i < list.length && list[i].kind === "entry") box.appendChild(entry(list[i++]));
          i--;
          into.appendChild(box);
          continue;
        }
        if (r.kind === "tool") {
          var grid = el("div", "tools");
          while (i < list.length && list[i].kind === "tool") tool(grid, list[i++]);
          i--;
          into.appendChild(grid);
          continue;
        }
        if (r.kind === "step" || r.kind === "practice") {
          var inner = [];
          while (i + 1 < list.length && (list[i + 1].kind === "practice" || list[i + 1].kind === "menu")) inner.push(list[++i]);
          into.appendChild(r.kind === "step" ? step(r, inner) : practiceBlock(r, inner));
          continue;
        }
        var n = row(r, i);
        if (n) into.appendChild(n);
      } catch (e) {
        into.appendChild(el("div", "t-error", "gemworks：" + (e && e.message ? e.message : String(e))));
      }
    }
  }

  function row(r, i) {
    var n;
    switch (r.kind) {
      case "text": return el("div", "wrap " + tone(r.tone), r.text);
      case "section": {
        n = el("div", "section" + (r.tucked ? " tucked" : ""));
        n.appendChild(el("span", "name", r.text));
        if (r.count !== undefined) n.appendChild(el("span", "dim", r.count));
        if (r.note) n.appendChild(el("span", "dim wrap", r.note));
        n.appendChild(el("span", "grow"));
        n.lastChild.style.flex = "1";
        (r.actions || []).forEach(function (b) { n.appendChild(btn(b)); });
        if (r.fold) n.appendChild(plain(r.tucked ? (r.open ? "▴" : "▾") : r.fold.label, r.fold.action, "dim"));
        return n;
      }
      case "judges": {
        n = el("div", "row");
        n.appendChild(el("span", "dim", r.lead));
        r.items.forEach(function (x) { n.appendChild(el("span", "chip " + x.judge, x.word)); n.appendChild(el("span", "dim", x.means)); });
        return n;
      }
      case "presses": {
        n = el("div", "row");
        if (r.lead) n.appendChild(el("span", "dim", r.lead));
        r.items.forEach(function (b) { n.appendChild(plain(b.label, b.action, "dim")); });
        if (r.icon) { var ic = plain(glyph(r.icon.glyph), r.icon.press.action, r.icon.on ? "" : "dim"); ic.title = r.icon.press.label; n.appendChild(ic); }
        return n;
      }
      case "button": return wrapRow(r.primary ? btn({ label: r.label, action: r.action, primary: true }) : plain(r.label, r.action));
      case "buttons": {
        n = el("div", "row");
        if (r.end) { var g = el("span", "grow"); g.style.flex = "1"; n.appendChild(g); }
        r.items.forEach(function (b) { n.appendChild(btn(b)); });
        return n;
      }
      case "label": return el("div", "label", r.text);
      case "check":
      case "radio": {
        n = el("div", "choice" + (r.on ? " on" : ""));
        n.appendChild(el("span", "mark", r.kind === "check" ? (r.on ? "☑" : "☐") : (r.on ? "●" : "○")));
        var words = el("div");
        words.appendChild(el("div", "", r.label));
        if (r.note) words.appendChild(el("div", "note wrap", r.note));
        n.appendChild(words);
        n.addEventListener("click", function () { press(r.action); });
        return n;
      }
      case "select": {
        n = el("div", "row");
        n.appendChild(el("span", "dim", r.label));
        var s = el("select");
        r.options.forEach(function (o) { var op = el("option", "", o.label); op.value = o.value; if (o.value === r.value) op.selected = true; s.appendChild(op); });
        s.addEventListener("change", function () { press(r.actions[s.value]); });
        var holder = el("span", "grow"); holder.appendChild(s); n.appendChild(holder);
        return n;
      }
      case "facts": {
        n = el("div", "facts");
        r.rows.forEach(function (kv) { n.appendChild(el("span", "k", kv[0])); n.appendChild(el("span", "wrap", kv[1])); });
        return n;
      }
      case "panel": {
        n = el("div", "panel");
        var lines = el("div", "grow");
        lines.style.flex = "1";
        r.lines.forEach(function (l) { var d = el("div", "wrap " + tone(l.tone), l.text); if (l.bold) d.style.fontWeight = "600"; lines.appendChild(d); });
        n.appendChild(lines);
        if (r.action) n.appendChild(btn(r.action));
        return n;
      }
      case "linkrow": {
        n = el("div", "row");
        r.items.forEach(function (x) { n.appendChild(link(x.href, x.label)); });
        return n;
      }
      case "rule": return el("hr", "hair");
      case "link": return wrapRow(link(r.href, r.label));
      case "input": {
        var inp = el("input");
        inp.type = "text";
        inp.placeholder = r.placeholder;
        if (r.value !== undefined) inp.value = r.value;
        if (r.field === "tool-search") inp.addEventListener("input", function () { clearTimeout(searchTimer); searchTimer = setTimeout(function () { typed(r.field, inp.value, r.target); }, 300); });
        inp.addEventListener("keydown", function (e) { if (e.key === "Enter") typed(r.field, inp.value, r.target); });
        return wrapRow(inp);
      }
      case "flow": {
        n = el("div");
        if (r.svg) n.appendChild(pic(r.svg, "flow"));
        else r.ranks.forEach(function (rank) {
          var line = el("div", "row");
          rank.forEach(function (st) { line.appendChild(el("span", "chip " + (st.current ? "you" : "model"), st.title)); });
          n.appendChild(line);
        });
        r.edges.filter(function (e) { return e.press; }).forEach(function (e) {
          var line = el("div", "row");
          line.appendChild(btn({ label: e.press.n + " " + e.name, action: e.press.action }));
          line.appendChild(el("span", "dim wrap", e.text));
          n.appendChild(line);
        });
        return n;
      }
      case "card": {
        n = el("div", "card");
        var top = el("div", "top");
        top.appendChild(el("span", "icon " + (ICON_TONE[r.icon] || ""), ICON[r.icon] || "?"));
        if (r.verb) top.appendChild(el("span", "dim", r.verb));
        top.appendChild(el("span", "title", r.title));
        if (r.tag) top.appendChild(el("span", "dim", r.tag));
        n.appendChild(top);
        r.detail.forEach(function (d) { n.appendChild(el("div", "dim wrap", d)); });
        if (r.actions.length > 0) {
          var acts = el("div", "row");
          acts.style.marginTop = "6px";
          r.actions.forEach(function (b) { acts.appendChild(btn(b)); });
          n.appendChild(acts);
        }
        return n;
      }
      case "image": return pic(r.svg, r.alt, r.width);
      case "heading": {
        n = el("div", "row");
        n.appendChild(el("b", "", r.text));
        if (r.sub) n.appendChild(el("span", "dim", r.sub));
        if (r.action) { var gg = el("span"); gg.style.flex = "1"; n.appendChild(gg); n.appendChild(plain(r.action.label, r.action.action)); }
        return n;
      }
      case "note": {
        n = el("div", "entry");
        n.style.cursor = "pointer";
        r.lines.forEach(function (l) { n.appendChild(el("div", "wrap", l)); });
        var tag = el("div", "dim", r.tag);
        tag.style.textAlign = "right";
        n.appendChild(tag);
        n.addEventListener("click", function () { press(r.action); });
        return n;
      }
      case "links": {
        n = el("div", "menu");
        r.items.forEach(function (x) { n.appendChild(x.href !== undefined ? link(x.href, x.label) : plain(x.label, x.action)); });
        return n;
      }
      case "event": {
        n = el("div");
        var top2 = el("div", "row");
        top2.appendChild(el("span", tone(r.tone === "normal" ? "dim" : r.tone), glyph(r.glyph)));
        top2.appendChild(el("span", "dim", r.at));
        top2.appendChild(el("span", tone(r.tone === "normal" ? "dim" : r.tone), r.label));
        top2.appendChild(plain(r.text, r.action));
        if (r.why) top2.appendChild(el("span", "dim", r.why));
        if (r.turn) top2.appendChild(el("span", "dim", r.turn));
        n.appendChild(top2);
        if (r.open) r.detail.forEach(function (d) { var dd = el("div", "dim wrap", d); dd.style.marginLeft = "40px"; n.appendChild(dd); });
        return n;
      }
      case "steps": {
        n = el("div", "cells");
        r.steps.forEach(function (s, k) { n.appendChild(el("span", s.current ? "cell-here" : s.passed ? "" : "cell-ahead", (k > 0 ? "→ " : "") + s.title + (s.passed ? " ✓" : ""))); });
        return n;
      }
      case "turn": {
        n = el("div", "turn" + (r.open || r.check === true ? " on" : ""));
        n.style.cursor = "pointer";
        if (r.check !== undefined) n.appendChild(el("span", "dim", r.check === null ? " " : r.check ? "☑" : "☐"));
        else if (r.fold) n.appendChild(el("span", "dim", r.open ? "▾" : "▸"));
        n.appendChild(el("span", "at", r.at));
        var body = el("div", "grow");
        body.style.flex = "1";
        body.appendChild(el("div", "wrap", r.text));
        if (r.did) body.appendChild(el("div", "dim wrap", r.did));
        n.appendChild(body);
        (r.icons || []).forEach(function (ic) { var b = plain(glyph(ic.glyph), ic.button.action, "dim"); b.title = ic.button.label; n.appendChild(b); });
        n.addEventListener("click", function () { press(r.action); });
        return n;
      }
      case "critique": return critique(r);
      case "menu": {
        n = el("div", "menu");
        r.items.forEach(function (b) { n.appendChild(plain(b.label, b.action, b.tone === "danger" ? "danger" : b.tone === "quiet" ? "dim" : "")); });
        return n;
      }
      case "prose": return el("div", "prose", r.text);
      case "work": {
        n = el("div", "work");
        var top3 = el("div", "row");
        if (r.tag) top3.appendChild(el("span", r.flow === "bugfix" ? "t-error" : r.flow === "design" ? "t-warning" : "t-success", r.tag));
        var title = r.open ? plain(r.title, r.open.action) : el("span", "", r.title);
        title.style.fontWeight = "600";
        top3.appendChild(title);
        var g3 = el("span"); g3.style.flex = "1"; top3.appendChild(g3);
        if (r.made) top3.appendChild(plain(r.made.label, r.made.action, "dim"));
        var go = plain("→", r.go.action, "dim");
        go.title = r.go.label;
        top3.appendChild(go);
        n.appendChild(top3);
        if (r.cells.length > 0) {
          var cells = el("div", "cells");
          r.cells.forEach(function (c) { cells.appendChild(el("span", "cell-" + c.cell, CELL[c.cell] + c.title)); });
          n.appendChild(cells);
        }
        // What it needs or what comes next whole, then the person's presses under it: a narrow pane has no room for both on a line.
        if (r.detail) n.appendChild(el("div", "dim wrap", r.detail));
        if (r.actions.length > 0) {
          var bot = el("div", "row");
          r.actions.forEach(function (b) { bot.appendChild(btn(b)); });
          n.appendChild(bot);
        }
        return n;
      }
    }
    return el("div", "dim", r.kind);
  }

  function wrapRow(child) { var n = el("div", "row"); n.appendChild(child); return n; }

  function entry(r) {
    var n = el("div", "entry" + (r.current ? " current" : ""));
    var top = el("div", "row");
    var name = r.action ? plain(r.title, r.action, tone(r.tone)) : el("span", tone(r.tone), r.title);
    if (r.current) name.style.fontWeight = "600";
    top.appendChild(name);
    var g = el("span"); g.style.flex = "1"; top.appendChild(g);
    if (r.tag) top.appendChild(el("span", "dim", r.tag));
    if (r.link) top.appendChild(link(r.link.href, r.link.label));
    if (r.extra) top.appendChild(plain(r.extra.label, r.extra.action, "dim"));
    if (r.open !== undefined) top.appendChild(el("span", "dim", r.open ? "▾" : "▸"));
    n.appendChild(top);
    if (r.detail !== undefined) n.appendChild(r.action ? plain(r.detail, r.action, "dim") : el("div", "dim wrap", r.detail));
    return n;
  }

  function tool(grid, r) {
    grid.appendChild(r.action ? plain(r.name, r.action, tone(r.tone)) : el("span", tone(r.tone), r.name));
    var use = el("span", "use", r.use + (r.guess ? "  " + r.guess : ""));
    use.title = r.use;
    grid.appendChild(use);
    grid.appendChild(el("span", tone(r.tone === "normal" ? "dim" : r.tone), r.count));
  }

  function practice(r) {
    var n = el("div", "row");
    var words = el("span", "grow wrap");
    words.style.flex = "1";
    words.appendChild(el("span", r.fresh ? "t-warning" : "dim", r.tag + "："));
    words.appendChild(document.createTextNode(r.text));
    if (r.why) words.appendChild(el("span", "dim", " — " + r.why));
    n.appendChild(words);
    if (r.count) n.appendChild(el("span", r.count.held ? "t-success" : "t-warning", r.count.text));
    r.actions.forEach(function (b) { n.appendChild(btn(b)); });
    return n;
  }

  function inside(box, inner) {
    inner.forEach(function (x, k) { box.appendChild(x.kind === "practice" ? practice(x) : row(x, k)); });
  }

  function practiceBlock(r, inner) {
    var box = el("div", "block");
    box.appendChild(practice(r));
    inside(box, inner);
    return box;
  }

  function step(r, inner) {
    var box = el("div", "block" + (r.here ? " here" : "") + (r.final ? " final" : ""));
    var top = el("div", "row");
    if (r.missing) {
      var gone = el("span", "dim", r.need ? r.title + " · " + r.need : r.title);
      gone.style.textDecoration = "line-through";
      top.appendChild(gone);
      var gg = el("span"); gg.style.flex = "1"; top.appendChild(gg);
      if (r.judge) top.appendChild(el("span", "dim", r.judge));
      top.appendChild(plain(r.missing.label, r.missing.action, "dim"));
      box.appendChild(top);
      return box;
    }
    var title = el("span", r.final ? "dim" : "", r.title);
    if (r.here) title.style.fontWeight = "600";
    top.appendChild(title);
    if (r.grown) top.appendChild(el("span", "t-warning", r.grown));
    if (r.need) { var need = el("span", "dim wrap", "· " + r.need); need.style.flex = "1"; top.appendChild(need); }
    else { var g2 = el("span"); g2.style.flex = "1"; top.appendChild(g2); }
    if (r.judge) top.appendChild(el("span", "chip " + r.judgeKind, r.judge));
    box.appendChild(top);
    if (r.prevents) box.appendChild(el("div", "dim wrap", r.prevents));
    if (r.on) { var on = el("div", "wrap", r.on); on.style.color = "var(--gw-accent)"; box.appendChild(on); }
    (r.rules || []).forEach(function (x) { box.appendChild(el("div", "t-warning wrap", "🔒 " + x)); });
    inside(box, inner);
    if (r.more) box.appendChild(plain(r.more.label, r.more.action, "dim"));
    return box;
  }

  function critique(r) {
    var box = el("div", "block critique");
    var top = el("div", "row");
    top.appendChild(el("span", "", r.text));
    r.counts.forEach(function (c) { top.appendChild(el("span", tone(c.tone), c.word + " " + c.n)); });
    var g = el("span"); g.style.flex = "1"; top.appendChild(g);
    r.actions.forEach(function (b) { top.appendChild(btn(b)); });
    box.appendChild(top);
    r.groups.forEach(function (gr) {
      var head = plain(gr.fold.label + " " + gr.text, gr.fold.action, tone(gr.tone));
      head.style.marginTop = "6px";
      box.appendChild(head);
      // A finding in a narrow pane: its title whole on its own line, then its lenses and the three words under it.
      gr.findings.forEach(function (f) {
        var item = el("div", "finding");
        item.appendChild(plain((f.detail !== undefined ? "▾ " : "▸ ") + f.title, f.toggle.action, "wrap"));
        (f.detail || []).forEach(function (d) { item.appendChild(el("div", "dim wrap", d)); });
        var line = el("div", "row");
        var lens = el("span", "dim", f.lenses);
        lens.style.flex = "1";
        line.appendChild(lens);
        f.options.forEach(function (o) {
          var b = el("button", "opt" + (o.on ? " on" : ""), o.press.label);
          b.addEventListener("click", function () { press(o.press.action); });
          line.appendChild(b);
        });
        item.appendChild(line);
        box.appendChild(item);
      });
    });
    if (r.confirm) { var c = el("div", "row"); var gc = el("span"); gc.style.flex = "1"; c.appendChild(gc); c.appendChild(btn({ label: r.confirm.label, action: r.confirm.action, primary: true })); box.appendChild(c); }
    return box;
  }

  // ---- asking again while shown ----
  function poll() {
    if (document.hidden || busy || (view && view.asking)) return later();
    call(BOARD).catch(function () {}).then(later);
  }
  function later() { setTimeout(poll, POLL_MS); }

  request("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "gemworks", version: "board" }, appCapabilities: {} }, 10000).then(function (r) {
    caps = (r && r.hostCapabilities) || {};
    hostName = (r && r.hostInfo && typeof r.hostInfo.name === "string") ? r.hostInfo.name : "";
    context((r && r.hostContext) || {});
    post({ jsonrpc: "2.0", method: "ui/notifications/initialized" });
    if (view) draw();
  }, function () { /* drawn from the tool's result and the polls all the same */ }).then(poll);
})();
</script>
</body></html>
`;
