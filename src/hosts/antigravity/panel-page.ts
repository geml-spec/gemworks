// The Gemworks panel's page for Antigravity's side pane: one self-contained HTML document (an MCP App, SEP-1865), served
// as `ui://gemworks/panel.html`. It speaks the MCP Apps bridge by hand over postMessage (`ui/initialize`, then the tool's
// result, the host's theme): no SDK, no network (the host's CSP blocks it anyway). It draws the board's rows
// (shell/panel.ts) the server returns, asks `panel_data` again every three seconds while it is shown, and redraws only
// when they changed. An answer button sends the answer into the conversation as the person's message (`ui/message`); an
// artifact opens in its own side pane tab (a file) or outside (an http(s) link). Every word of the record is put in with
// textContent, never as markup. Kept as a string so the bundle serves it with nothing beside it.

/** The panel's address and the type Antigravity draws as an app. */
export const PANEL_URI = "ui://gemworks/panel.html";
export const PANEL_MIME = "text/html;profile=mcp-app";
/** The app-only tool the page asks for the board's rows. */
export const PANEL_DATA_TOOL = "panel_data";

export const PANEL_HTML = String.raw`<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gemworks</title>
<style>
  :root {
    --color-background-primary:#070708; --color-background-secondary:#131317; --color-background-tertiary:rgb(255 255 255 / 0.075);
    --color-text-primary:#ffffff; --color-text-secondary:#bcbdc6; --color-text-tertiary:#87888f; --color-text-success:#7aae66; --color-text-warning:#f3c949; --color-text-info:#6a9fcb;
    --color-border-primary:rgb(255 255 255 / 0.08); --color-ring-primary:#2f71e3;
    --font-sans:system-ui,-apple-system,"Segoe UI",Roboto,"Microsoft YaHei",sans-serif;
    --gw-red:#ef3b3f;
    color-scheme: dark;
  }
  :root[data-theme="light"] {
    --color-background-primary:#ffffff; --color-background-secondary:#f5f5f7; --color-background-tertiary:rgb(0 0 0 / 0.05);
    --color-text-primary:#1f1f1f; --color-text-secondary:#444650; --color-text-tertiary:#73747c; --color-text-success:#3f7a2a; --color-text-warning:#8a6a00; --color-text-info:#2f6aa8;
    --color-border-primary:rgb(0 0 0 / 0.1); --gw-red:#d62d31;
    color-scheme: light;
  }
  html, body { margin:0; height:100%; background:var(--color-background-primary); color:var(--color-text-primary); font-family:var(--font-sans); }
  #app { height:100%; overflow:auto; box-sizing:border-box; padding:12px 14px 48px; font-size:13px; line-height:1.45; }
  .head { display:flex; align-items:center; gap:6px; margin-bottom:4px; }
  .head b { font-weight:600; }
  .head .dim { color:var(--color-text-tertiary); font-size:12px; margin-left:auto; white-space:nowrap; }
  h2 { font-size:12px; font-weight:600; color:var(--color-text-secondary); margin:16px 0 6px; }
  h2 .n { color:var(--color-text-tertiary); font-weight:400; margin-left:6px; }
  .card { background:var(--color-background-secondary); border:1px solid var(--color-border-primary); border-radius:8px; padding:9px 10px; margin-bottom:8px; }
  .about { font-size:12px; color:var(--color-text-tertiary); margin-bottom:3px; overflow-wrap:anywhere; }
  .ask { margin-bottom:8px; overflow-wrap:anywhere; }
  .btns { display:flex; flex-wrap:wrap; gap:6px; }
  .btn { font:inherit; font-size:12px; border-radius:999px; padding:3px 12px; cursor:pointer; border:1px solid var(--color-border-primary); background:var(--color-background-tertiary); color:var(--color-text-primary); }
  .btn.first { background:var(--color-ring-primary); border-color:var(--color-ring-primary); color:#fff; }
  .btn:hover { filter:brightness(1.15); }
  .btn:disabled { opacity:0.5; cursor:default; filter:none; }
  .chip { font-size:12px; border-radius:999px; padding:3px 12px; border:1px solid var(--color-border-primary); color:var(--color-text-secondary); }
  .item { padding:8px 0; border-bottom:1px solid var(--color-border-primary); cursor:pointer; }
  .item:last-child { border-bottom:0; }
  .t { display:flex; gap:6px; align-items:baseline; }
  .t .title { overflow-wrap:anywhere; }
  .t .id { color:var(--color-text-tertiary); font-size:11px; white-space:nowrap; }
  .tag { font-size:11px; padding:0 6px; border-radius:4px; white-space:nowrap; margin-left:auto; }
  .tag.you { color:var(--color-text-warning); background:color-mix(in srgb, var(--color-text-warning) 15%, transparent); }
  .tag.me { color:var(--color-text-secondary); background:var(--color-background-tertiary); }
  .steps { font-size:11.5px; color:var(--color-text-tertiary); margin:3px 0; }
  .steps .met { color:var(--color-text-success); }
  .steps .here { color:var(--gw-red); font-weight:600; }
  .steps .skipped { text-decoration:line-through; }
  .line { font-size:12px; color:var(--color-text-secondary); overflow-wrap:anywhere; }
  .line .k { color:var(--color-text-tertiary); margin-right:4px; }
  .more { display:none; margin-top:4px; }
  .item.open .more { display:block; }
  .fold { color:var(--color-text-tertiary); font-size:12px; cursor:pointer; padding:6px 0; background:none; border:0; font-family:inherit; }
  .row { display:flex; gap:8px; font-size:12px; padding:4px 0; align-items:baseline; }
  .row .grow { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .link { background:none; border:0; padding:0; font:inherit; color:var(--color-text-info); cursor:pointer; text-align:left; }
  .link:hover { text-decoration:underline; }
  .row .dim { color:var(--color-text-tertiary); white-space:nowrap; }
  .none { color:var(--color-text-tertiary); font-size:12px; padding:2px 0 4px; }
  .toast { position:fixed; left:14px; right:14px; bottom:12px; background:var(--color-background-secondary); border:1px solid var(--color-border-primary); border-radius:6px; padding:6px 10px; font-size:12px; color:var(--color-text-secondary); display:none; }
  .toast.on { display:block; }
</style></head>
<body>
<div id="app">
  <div class="head"><svg viewBox="17.5 17 66 66" width="16" height="16" aria-hidden="true"><polygon points="27,20 55,20 79,50 67,50 48,30 35,30 51,50 39,50 22,30 22,25" fill="#06b6d4"/><polygon points="27,80 55,80 79,50 67,50 48,70 35,70 51,50 39,50 22,70 22,75" fill="#8b5cf6"/><polygon points="39,50 45,42 51,50 45,58" fill="#67e8f9"/><polygon points="67,50 73,42 79,50 73,58" fill="#67e8f9"/></svg><b>Gemworks</b><span id="project"></span><span id="meta" class="dim"></span></div>
  <div id="body"></div>
</div>
<div id="toast" class="toast" role="status"></div>
<script>
(function () {
  "use strict";
  var DATA_TOOL = "panel_data";
  var POLL_MS = 3000;
  var pending = new Map();
  var nextId = 1;
  var caps = {};
  var locale = "";
  var view = null;
  var drawn = "";
  var opened = new Set();
  var heldOpen = false;
  var toastTimer = 0;

  function post(msg) { window.parent.postMessage(msg, "*"); }
  function request(method, params, ms) {
    var id = nextId++;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { pending.delete(id); reject(new Error("timeout")); }, ms || 10000);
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
      // The host asks: ping, teardown. Nothing else is answered but "not here".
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

  function take(data) {
    if (data === null || typeof data !== "object" || !Array.isArray(data.items) || data.words === null || typeof data.words !== "object") return;
    view = data;
    // The time it was read changes every minute: the header says it, and only a change in the rows redraws them.
    document.getElementById("meta").textContent = [data.version, data.updated].filter(Boolean).join(" · ");
    var key = JSON.stringify(Object.assign({}, data, { updated: "" }));
    if (key === drawn) return;
    drawn = key;
    draw();
  }

  function w(key, arg) {
    var text = view && typeof view.words[key] === "string" ? view.words[key] : key;
    return arg === undefined ? text : text.replace("{0}", String(arg));
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function heading(key, count) {
    var h = el("h2", "", w(key));
    if (count > 0) h.appendChild(el("span", "n", String(count)));
    return h;
  }
  function toast(text) {
    var t = document.getElementById("toast");
    t.textContent = text;
    t.className = "toast on";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = "toast"; }, 2500);
  }

  function say(text, buttons) {
    buttons.forEach(function (b) { b.disabled = true; });
    var as = function (content) { return request("ui/message", { role: "user", content: content }, 15000); };
    as([{ type: "text", text: text }]).catch(function (e) {
      // The spec's own example gives one content block, not a list: tried once more only when the shape was refused.
      if (e && typeof e.message === "string" && /format|invalid|param/i.test(e.message)) return as({ type: "text", text: text });
      throw e;
    }).then(function () { toast(w("已在对话里替你说：「{0}」", text)); }, function (e) {
      buttons.forEach(function (b) { b.disabled = false; });
      toast(w("没发出去：{0}", e && e.message ? e.message : text));
    });
  }

  function openLink(name, href) {
    var fail = function () { toast(w("打不开：{0}", name)); };
    if (/^https?:\/\//i.test(href)) {
      if (!caps.openLinks) return fail();
      request("ui/open-link", { url: href }).catch(fail);
    } else if (/^file:\/\//i.test(href)) {
      request("com.google.antigravity/toggle-aux-pane", { tabType: "fileView", uri: href }).then(function (r) { if (r && r.isError) fail(); }, fail);
    } else fail();
  }

  function itemRow(item) {
    var row = el("div", "item" + (opened.has(item.id) ? " open" : ""));
    var top = el("div", "t");
    top.appendChild(el("span", "title", item.title));
    top.appendChild(el("span", "id", "#" + item.id));
    top.appendChild(item.held ? el("span", "tag me", w("暂缓")) : item.whose === "you" ? el("span", "tag you", w("等你")) : el("span", "tag me", w("进行中")));
    row.appendChild(top);
    var steps = el("div", "steps");
    item.steps.forEach(function (s, i) {
      if (i > 0) steps.appendChild(document.createTextNode(" → "));
      steps.appendChild(el("span", s.cell, s.cell === "met" ? s.title + " ✓" : s.title));
    });
    row.appendChild(steps);
    var line = function (key, text, into) {
      if (!text) return;
      var l = el("div", "line");
      l.appendChild(el("span", "k", w(key)));
      l.appendChild(document.createTextNode(text));
      into.appendChild(l);
    };
    line("还要什么", item.needs, row);
    var more = el("div", "more");
    line("接下来", item.next, more);
    line("目标", item.goal, more);
    row.appendChild(more);
    row.addEventListener("click", function () {
      if (opened.has(item.id)) opened.delete(item.id); else opened.add(item.id);
      row.className = "item" + (opened.has(item.id) ? " open" : "");
    });
    return row;
  }

  function draw() {
    document.getElementById("project").textContent = view.project ? "· " + view.project : "";
    document.getElementById("meta").textContent = [view.version, view.updated].filter(Boolean).join(" · ");
    var app = document.getElementById("app");
    var scrolled = app.scrollTop;
    var body = document.getElementById("body");
    body.replaceChildren();
    // No project yet: Antigravity's hooks name the conversation's project at its first message.
    if (!view.project) {
      body.appendChild(el("div", "none", w("这个对话发出第一条消息后，这里显示它所在项目的工作。")));
      app.scrollTop = scrolled;
      return;
    }

    body.appendChild(heading("等你", view.waiting.length));
    if (view.waiting.length === 0) body.appendChild(el("div", "none", w("没有要你定的事。")));
    view.waiting.forEach(function (q) {
      var card = el("div", "card");
      if (q.about) card.appendChild(el("div", "about", q.about));
      card.appendChild(el("div", "ask", q.ask));
      var btns = el("div", "btns");
      var made = [];
      q.say.forEach(function (s, i) {
        if (caps.message) {
          var b = el("button", "btn" + (i === 0 ? " first" : ""), s);
          b.type = "button";
          // What the press says names what it answers ("question：answer"), as the band's press does.
          var sent = Array.isArray(q.send) && typeof q.send[i] === "string" ? q.send[i] : s;
          b.addEventListener("click", function (e) { e.stopPropagation(); say(sent, made); });
          made.push(b);
          btns.appendChild(b);
        } else btns.appendChild(el("span", "chip", s));
      });
      card.appendChild(btns);
      body.appendChild(card);
    });

    var open = view.items.filter(function (i) { return !i.held; });
    var held = view.items.filter(function (i) { return i.held; });
    body.appendChild(heading("工作项", open.length));
    if (open.length === 0) body.appendChild(el("div", "none", w("没有进行中的工作项。")));
    else { var c = el("div", "card"); open.forEach(function (i) { c.appendChild(itemRow(i)); }); body.appendChild(c); }
    if (held.length > 0) {
      var fold = el("button", "fold", w("暂缓 {0} 件", held.length) + (heldOpen ? " ▾" : " ▸"));
      fold.type = "button";
      var box = el("div", "card");
      box.style.display = heldOpen ? "block" : "none";
      held.forEach(function (i) { box.appendChild(itemRow(i)); });
      fold.addEventListener("click", function () {
        heldOpen = !heldOpen;
        box.style.display = heldOpen ? "block" : "none";
        fold.textContent = w("暂缓 {0} 件", held.length) + (heldOpen ? " ▾" : " ▸");
      });
      body.appendChild(fold);
      body.appendChild(box);
    }

    body.appendChild(heading("产物", 0));
    if (view.artifacts.length === 0) body.appendChild(el("div", "none", w("还没有产物。")));
    view.artifacts.forEach(function (a) {
      var r = el("div", "row");
      if (a.href) {
        var l = el("button", "link grow", a.name);
        l.type = "button";
        l.title = a.name;
        l.addEventListener("click", function () { openLink(a.name, a.href); });
        r.appendChild(l);
      } else r.appendChild(el("span", "grow", a.name));
      r.appendChild(el("span", "dim", "#" + a.item + " · v" + a.version + " · " + a.at));
      body.appendChild(r);
    });

    body.appendChild(heading("其他会话的决定", 0));
    if (view.decisions.length === 0) body.appendChild(el("div", "none", w("还没有。")));
    view.decisions.forEach(function (d) {
      var r = el("div", "row");
      var t = el("span", "grow", d.text);
      t.title = d.text;
      r.appendChild(t);
      r.appendChild(el("span", "dim", d.host + " · " + d.at));
      body.appendChild(r);
    });
    app.scrollTop = scrolled;
  }

  function poll() {
    if (document.hidden) return later();
    request("tools/call", { name: DATA_TOOL, arguments: locale ? { locale: locale } : {} }, 10000)
      .then(function (r) { if (r && !r.isError) take(r.structuredContent); }, function () { /* asked again next time */ })
      .then(later);
  }
  function later() { setTimeout(poll, POLL_MS); }

  request("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "gemworks", version: "panel" }, appCapabilities: {} }, 10000).then(function (r) {
    caps = (r && r.hostCapabilities) || {};
    context((r && r.hostContext) || {});
    post({ jsonrpc: "2.0", method: "ui/notifications/initialized" });
    if (view) draw();
  }, function () { /* drawn from the tool's result and the polls all the same */ }).then(poll);
})();
</script>
</body></html>
`;
