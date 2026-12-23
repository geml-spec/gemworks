# Changelog

## [0.4.71] — 2026-12-23

- **Codex's desktop app gets the board.** The same board as in Claude Code and
  Antigravity opens as a Gemworks tab beside a conversation: the band's line at
  the top, the five tabs and the dialogs. You open it from the side panel's …
  menu; Codex lets no plugin open a tab by itself, and the model calling it only
  puts a card in the chat. The board finds the conversation's project even while
  the plugin's hooks are not trusted yet, once the conversation has sent its
  first message. A button that speaks for you shows its words first and sends
  them only when you press 说出去. Codex's command line cannot draw the board and
  keeps the GEML board page. Codex keeps a plugin's list of tools until it
  quits, so after updating, quit it completely, from the tray too, and start it
  again.

- **Pi Desktop works on the right project.** Pi Desktop runs every session in
  one process that stays in its install folder, and gemworks took that folder
  for the project, so the record, the rules and the board were read and written
  in the wrong place. Each session now uses its own folder.

- **Pi Desktop's PowerShell is a command.** A rule that holds a command now
  holds one run through Pi Desktop's `powershell` tool too, and a turn that only
  ran one is still asked for its work item.

- **The band and the board on Pi.** In Pi Desktop the band sits by the input
  box instead of scrolling away at the top of the conversation, and `/gemworks`
  opens the board over the window. Ctrl+Shift+B opens it as well, where Pi lets
  an extension register a shortcut.

## [0.4.67] — 2026-12-17

- **A press sends its words again.** In Claude Code, a button on the band or
  the board (an answer, 好，做吧, coming back to a work item, splitting or
  removing turns, closing a merged item) sends its words in your name, as it
  did before 0.4.56; the transcript shows them as yours. Where Claude Code will
  not send them, over a remote connection for one, they wait in the prompt box.
  A draft you add to (continuing from a session, a brief) and
  `/reload-plugins` still go in the prompt box. On Antigravity, words written
  by the model are shown to you first and go only when you press 说出去.

- **A critique's findings belong to their work item.** Triage no longer turns
  each finding into a work item of its own. The ones to fix and the ones for
  later hang under the item, the board shows them as one line (评论 N 条：要改 ·
  以后再说 · 已改) that unfolds, and the item goes back to its work step until
  the ones to fix are done. Tick some for later and 拿出来做 makes one new item
  of them, with one set of requirements. Closing an item that still has ones to
  fix takes those out into a new item instead of leaving them under a closed
  one.

- **Steps renamed.** The feature flow's steps are 需求 (Requirements), 方案
  (Approach) and, like every flow's last step, 验收 (Accept). A project whose
  own flow files still carry a name gemworks has since changed is asked once:
  the model drafts new words for the whole flow, and the flow tab shows them
  old beside new for you to take or turn down. Nothing changes until you take
  them. A flow file edited by hand is read again at once.

- **A press is not undone by a report made from an old read.** When you press
  on the board of one session while another session reports on the same work
  item, the report no longer puts the item back the way it was; and a report
  that leaves out the status keeps a finished item finished.

- **A rule reads the work item the session was last about.** With several
  items in a session, an older one about something else no longer holds a call
  the rule's step has nothing to do with.

- **The upgrade dialog spares a changed folder.** On Antigravity, the update
  command is given only for a plugin folder cloned from the `plugin` branch,
  and it keeps local changes (`git reset --keep`).

- **The plugin directory's terms.** The README says which settings and
  instructions files the plugin edits and how what it reads leaves the
  machine, and the `plugin` branch carries what the Antigravity Marketplace
  asks of it.

## [0.4.56] — 2026-12-15

- **Antigravity gets the same board as Claude Code.** Installed as a plugin
  from the `plugin` branch, gemworks shows its board in a side pane beside an
  Antigravity conversation: the band's line at the top, the five tabs and the
  dialogs, built by the same code as Claude Code's. A press that answers says
  its words in the conversation, since there is no prompt box to fill; a brief
  goes to the model with your next message. The board opens by itself at a
  conversation's first message after Antigravity starts, and once closed stays
  closed until the next start; … → Plugins → gemworks opens it too. The MCP
  server answers Antigravity's newer handshake (`server/discover`), so its
  model reaches the gemworks tools.

- **Antigravity's calls are held before they run.** A call a project rule
  holds, and a command only you may run, is refused before it runs, with the
  reason; a push or anything else that leaves the machine is put to you in
  Antigravity's own confirmation, every time. 改成规定 works from its flow tab.
  What Antigravity cannot have is listed in `docs/hosts.md`: the corrections
  ledger and the background critique (they need Claude Code's small model and
  subagents), arranging a conversation's turns, the screenshot button and the
  clipboard.

- **Two plugin branches.** Publishing writes `plugin`, the whole package,
  which Antigravity installs from, and `claude-plugin`, the cut Anthropic's
  plugin directory reads.

- **The upgrade dialog gives this host's update command.** Claude Code's is
  `claude plugin update`; in an Antigravity plugin folder cloned from the
  `plugin` branch, it is the two git commands that bring the folder up to
  date, and a restart loads them.

- **No update check against npm.** The board no longer asks the npm registry
  for the newest version: the plugin makes no network call of its own. The
  upgrade dialog shows the version and the update command, which says itself
  whether there is a newer one. The README says what the plugin reads and
  where that goes.

- **A press fills the prompt box; nothing is sent until you press Enter.** In
  Claude Code, every button that used to send a prompt in your name (an answer
  on the band, 好，做吧, coming back to a work item, splitting or removing
  turns, closing a merged item) puts its words in the prompt box at the
  cursor, and 重载插件 puts `/reload-plugins` there instead of running it.

- **A step with two ways back asks which one.** Where a step you judge has
  several ways back (你要改 to the mockup, 方向不对 to 定稿), each gets its own
  button. An item sent back to a step owes it from then on, even a step its
  flow gained after the item had passed that place.

- **Settings reach every open session.** A switch turned in one session (the
  language, the diagnosis, …) reaches the sessions already open at their next
  prompt, without a restart. The diagnosis is a switch in the settings dialog
  again, and every dialog's close button sits centred under a rule.

- **Hosts by name.** The sessions tab, the decisions beside a prompt and the
  board page name every host from one table, Antigravity included; a session
  exported as Markdown says which host it ran on.

- **The background critique may spend up to 1M tokens a project a day**, up
  from 660k.

- **The board stays where it was scrolled** on the desktop app, which had
  walked it back up a row at each drawing.

## [0.4.28] — 2026-12-12

- **A step before the mockup: 定稿 (settle).** The feature and design flows
  start with a step that settles five things, each with its own answer: what
  the work is measured against, where its definition is kept, how things stand
  now, what it will not do, and how it is accepted. A step can list such a
  checklist in its flow file; the board shows what is still unanswered, and
  the sign-off sheet lists each answer with the words it came from. Nothing is
  held: an unanswered item is a reminder.

- **A brief for a new session.** 生成简报 on a work item, or the `brief`
  tool, puts together the item's goal, its checklist answers and what was
  decided on it (your own words quoted, a model's notes marked as such), and
  opens with one fixed line: check this against the code first, and stop and
  ask where it does not match.

- **Acceptance, line by line, with the environment it ran in.** A work item's
  acceptance lines each carry their own evidence and one of four environments:
  unit tests, stubs, real and local, production. A flow's verify step names
  the least it accepts (real and local unless it says otherwise); a line
  proved only in a weaker one is marked on the board and listed as a gap on
  the sign-off sheet. The environment is what the model says: the sheet shows
  it beside the command the plugin saw, and the plugin runs nothing itself.

- **A session handed a brief follows its work item.** In Claude Code, a
  session whose prompt carries a brief records to the project the brief came
  from, so its reports update the same work item from another repository. A
  question it asks stands under that item on the other sessions' boards as
  text, to be answered in the session that asked it, and their models are told
  not to ask it again. A session started without a brief is not recognized:
  the host tells a session nothing about the one that started it.

## [0.4.23] — 2026-12-11

- **Sessions start faster.** Each session keeps one Node running for the
  bridge (`gemworks hook --serve`) instead of starting one for every request:
  a request it takes is answered in a few milliseconds instead of about a third
  of a second. The Node found at the first start is remembered, so later starts
  search for none, and a start reads the board once. A request made while that
  Node is busy, the two slow ones (gh's facts for the band, the list of every
  transcript), and every request on a Claude Code that cannot hold a child start
  a Node of their own, as before, and so does anything that goes wrong. Reading
  past sessions into the record waits 100 ms between files instead of 300.

- **One export for a session, found from any project.** Exporting a session,
  this one or another, writes the same file: every prompt with its answer and
  the decisions, from the project's session record. It goes to
  `~/.gemworks/exports/` unless you choose Downloads, the desktop or a path.
  导入 on the sessions tab lists the sessions exported there, in the project's
  `.geml/exports/`, in Downloads and on the desktop, each once by its newest
  export, named by its first prompt with its turns and its project; picking one
  puts its file in the prompt box to carry on from. A path typed in either
  dialog may keep its quotes or a leading @.

- **A resumed session's prompts come back.** The sessions tab kept the prompts
  of the last few sessions only, so a session resumed after many others showed
  an empty 本会话. Its prompts now come back from the project's session record,
  each with the first sentence of its answer, and the tab keeps ten sessions
  instead of eight.

- **A project with no workflow exports a session too.** What needs a workflow
  there (its verbs, a new work item, a journal export) now says so instead of
  answering as if it were done.

## [0.4.16] — 2026-12-01

- **The critique runs on three more flows.** A feature is critiqued after
  verify, before you confirm it, for intent and security, and for interaction
  when it has screenshots. A design is critiqued after the mockup, before you
  approve it, for intent, interaction and visuals, and accessibility. A research
  item is critiqued after the probe, before you decide, for holes in the
  argument and for how reliable its sources are. As on docs, the critique runs
  in the background, is sized and capped, and holds nothing.

- **A step added to a flow is not owed by work done before it.** A step can
  carry the date it joined its flow. An item that passed the step before it
  earlier than that date is not critiqued, and it is not counted as a gap: its
  sign-off sheet says the step joined the flow after it passed, and the verdict
  counts only the steps it owed.

- **The critique is named 评论**, wherever the board shows it, and so is the
  setting that switches it off, 后台评论.

- **The board's words are plainer.** Colloquial and first-person labels became
  the wording products commonly use: 等你定 is 待你决定, 我在做 is 进行中,
  接下来我去 is 下一步, and the triage buttons are 采纳 / 不采纳 / 以后 / 已改.
  The flow tab's 所有时候的做法 is now 通用化做法 and is open by default. Some
  English labels changed with them: Under way, Pending, Deny.

## [0.4.14] — 2026-11-30

- **Expert critique on the docs flow.** After 照着做一遍, a docs work item is
  critiqued in the background: the model runs one read-only subagent per lens
  (audience, style, facts and getting started) and hands back the merged
  findings, each checked against the sources, with a severity and a fix. It
  never interrupts the conversation or holds the final confirm. Lenses are data
  in three layers — shipped, `~/.gemworks/lenses.geml` and the project's
  `.geml/lenses.geml` — merged by id; a row adds one, its id with
  `"deleted":true` takes one out.

- **Findings are triaged on the board.** The band says how many wait; under the
  item on the work items tab each finding has 收 / 不收 / 以后 / 已改, the
  recommended one chosen, and 确定 gives every word at once. A finding taken
  becomes a work item on the same flow, re-checked at its own critique by the
  lenses that raised it; one for later is put aside; declined and already fixed
  ones are written on the sign-off sheet.

- **The critique is sized, capped and can be switched off.** The model measures
  the change as small, medium or large and runs one lens, the first two or
  three, or all; the size is on the board and the sheet. What critiques spend is
  counted per project per day, cache reads at a tenth: past 1M tokens no new
  critique starts until the next day, and the tools tab shows the spend.
  后台会审 in the board settings, on by default, switches it off; an item that
  reaches its critique then is recorded as not critiqued.

- **The process audit says where acceptance falls short.** The sign-off sheet
  lists each step met without evidence, with evidence of a run that failed or
  that the session never saw, judged yours without your words, skipped, or left
  unfinished on an item closed early, and its verdict counts the steps that
  passed. The flow tab counts finished items with gaps, and the work tool names
  them when an item is closed short. Gaps are reported, never refused.

- **Online documents a turn wrote are among its artifacts.** A Lark, Google,
  Notion, Confluence, Office online, Tencent Docs, Yuque, DingTalk or Kingsoft
  document written with a CLI or an MCP tool is listed under 在线文档 on the 产物
  tab and under its work item, one version per turn; past transcripts are read
  the same way.

- **Fixed:** a reply reminding of an older question no longer counts as a
  question waiting — only the questions the model registers wait on you; an
  answer pressed on the band is recorded as your prompt, so a choice made with
  it is yours; a work item whose flow has since dropped a step it met can still
  be closed; `scripts/sync-dev.mjs` removes from the install folder what the
  checkout no longer holds.

## [0.4.0] — 2026-11-27

- **Five more hosts.** OpenCode, Devin (formerly Windsurf), TRAE and Kiro each
  install with `gemworks <host> install`, and Antigravity installs gemworks as a
  plugin from the `plugin` branch. A rule made with 改成规定 now holds calls on
  every host that sees a call before it runs — all but Antigravity — not only in
  Claude Code.

- **Outward actions are asked about first.** In Claude Code, a push, a pull
  request or a release, a package published, a deployment, a request that sends
  data and an MCP tool that writes somewhere else are put to you before they
  run, workflow or none: this time, always, or not. "Always" is a row in
  `.geml/tools.geml`; the tools tab lists those rows, and deleting one brings
  the question back.

- **A decision says whose it is.** A choice the model records as yours is yours
  only when your own words for it are in a prompt you gave in that session, or
  you pressed it on the band; the rest is marked as the model's, and other
  sessions see the two apart.

- **The flow tab shows how the work goes.** It says how the flows apply and
  which work stands at which step; what the project changed in a shipped flow,
  with a step taken out crossed out and a press to put it back; how each flow
  grew, a day at a time; and the flows the project grew for work the shipped
  ones did not fit. A reference is imported from the + on the tab.

- **Practices say how they fared.** The reminders beside a prompt say why each
  practice was learned and how often you corrected the same thing before and
  since. Before the model writes a practice it sees the five closest ones and
  says whether its own is new or rewrites one.

- **Starter flows alone are enough.** In a project with no workflow, the first
  start reads past transcripts into the shared record, sign-off sheets are
  written, and the tools tab lists the tools that ran.

- **The sessions tab shows what you typed**, without the host's reminders, and
  the English board reads right and fits a narrow pane.

- **When a newer Claude Code drops a call gemworks needs**, the band says which
  one and lets every tool call through; the about dialog names the Claude Code
  version. `GEMWORKS_GIT_TIMEOUT_MS` sets each git and gh call's deadline, ten
  seconds by default.

- **A question answered while a turn runs is settled at once**, not asked
  again. Also fixed: two prompts in the same second both reach the corrections
  ledger; a worktree git pruned is no longer taken for a checkout; Pi's band
  shows a work item whose flow was deleted at the step it reached, not as done;
  the `.gitignore` gemworks writes into `.geml/` covers every file it keeps
  there.

## [0.3.15] — 2026-11-11

- **Two more hosts: Cursor and Qwen Code.** `gemworks cursor install` and
  `gemworks qwen install` add the hooks and the gemworks MCP server to the
  host's own settings, keeping what is there and refusing a settings file that
  is not plain JSON. Both get the stage, the work loop and the tool gate; on
  Cursor a turn's work items go with its first tool result, since its prompt
  hook cannot speak to the model.

- **The flow tab as its design has it.** Each step is a block with a bar down
  its left edge, the step a work item stands at shaded, and who judges it a
  tinted chip. A practice reads "tag: words — where it came from" on one
  wrapped line with its buttons beside it; its layer and sharing are under
  "⋯". At the pane's usual width a practice's words are no longer cut short.

- **A failing-practice card only for corrections about that practice.** A
  correction counts against a practice once the model has read it against the
  practice's own words and found that it holds; a bare "not fixed", a pasted
  link or a question never counts. Cards that came back after every Keep stop.

## [0.3.9] — 2026-11-10

- **Ten starter flows.** Besides new design, new feature, bugfix and optimize:
  incident, review, research, refactor, docs and analysis. Bugfix finds the
  root cause and writes a failing test before the fix. Every step says who
  judges it and what it prevents, in English and Japanese too. A session open
  across an upgrade reads the new flows when it reloads.

- **A sign-off sheet for every work item.** `.geml/signoffs/<id>.geml` says
  for each step who judged it, on what grounds and when, with the commits and
  artifacts of the work; it is kept among the item's artifacts once the item
  is done.

- **On npm as `@geml/gemworks`.** The marketplace installs the plugin from it,
  and the earlier names `gemworks` and `gemwork` get every release too.

- The GEML board page that hosts without a panel show is written in your
  language (`GEMWORKS_LANG`, else the locale). The name gemflow is gone:
  `.geml/gemflow.geml` is no longer read.

## [0.3.0] — 2026-11-09

The first release for people outside the project: a workbench beside your agent chat. It keeps track of the work, the
things it makes and what you have learned, and lets your workflows grow from your own corrections. Claude Code is the
host it is made for.

- **Where the work stands.** A line above the prompt names the work item this session is on, the step it stands at and
  what waits on you, with buttons for your answers. `/gemworks board` opens the board: sessions, work items, artifacts,
  flows and tools.

- **Work items on light flows.** The model reports each turn's work items on one of four flows — new design, new
  feature, bugfix, optimize — or on one your project adds. A step you judge is met only by your word or your press.

- **Artifacts.** The documents, pages, pictures and links the work made are kept under their work item; a file Git
  does not keep has each version copied into `.geml/`.

- **Lessons, and flows that grow.** A practice is recorded on the step it belongs to and comes back as a reminder when
  the next work item reaches that step. Your typed corrections are labelled by a small model on your own Claude account
  (you can turn this off in the settings) and gathered into themes. A kind of work you keep correcting gets a flow
  proposed, and so does a step that keeps being done; nothing changes until you accept.

- **Several sessions, one record.** A decision noted in one session is told to the project's other sessions, on other
  branches and worktrees too.

- **First start.** Gemworks reads the project's earlier sessions once, in the background; what it reads stays in
  `.geml/` on this machine.

- **Other hosts.** Codex, Antigravity, DeepSeek Harness, Pi and any MCP host get the same tools and record, with a GEML
  page or their own panel as the board. They are new in this release and have not been tried on real installs yet.

- Needs Node 22 and Claude Code 2.1.275 or later; install in two lines (see the README).

## [0.2.1] — 2026-10-16

- **gemworks**: the board shows what a work item's work made. The files its
  work writes go into its journal as `#wrote-N` blocks, once per file per
  stage, outside the hash chain; the item file itself is not one of them.
  The items tab opens on the current work item's artifacts — under a file
  unit the item file's `#result` section, then the files written and the
  commits of its window — and names its unit; an approval card has a button
  to the artifacts. The matter workflow asks for a `# 结果 {#result}`
  section.

- **gemworks**: the matter workflow, a fifth bundled template. One matter is
  one work item, a file under `.geml/matters/`: noted → deciding → doing →
  checking → done, with parked beside. The model moves a noted matter on
  once its cause and options are written in it; every other way out is a
  person's button, and doing moves to checking when the check passes or a
  person ticks `accept-now`. Its uses are `note` (the matter file itself),
  `edit` (any other file, only in doing) and `check`.

- **gemworks**: a tool that writes files is keyed by the file, `<tool>(<path>)`.
  A row naming the tool alone takes it with any path, so every dictionary
  written so far reads as before; `<tool>(<glob>)` takes the calls on a path
  that ends in a match of the glob, and the longest literal wins, so
  `Edit(.geml/matters/*)` and `Edit` can be two uses. A file unit's glob that
  names `.geml` as its first segment reaches inside it, never its journals.

- **gemworks**: a file unit may keep its state in the item file. With
  `flow-state-key` in the workflow's meta, the item file says where its work
  item stands under that key, written back after an operation that leaves it
  saying otherwise; where there is no journal the item starts in that state.
  The item's fingerprint leaves the line out, so writing it back expires no
  evidence. A workflow without the key never writes its item files.

- **gemworks**: the band ends with a Board button whenever there is a
  workflow, and the board's tabs wrap instead of running off a narrow pane.

- **gemworks**: the band is there by default, and a project with no workflow
  is offered one. Before the bridge answers the band says it is starting;
  with no workflow it says so, names the bundled workflow that fits what the
  directory holds — `suggestWorkflow` in the CLI, carried as
  `ShellStatus.suggest`: `episodes/` or a geml-media document → video, a
  deploy configuration (wrangler, fly, vercel, netlify, render, a Dockerfile
  or compose file) → dev, a build manifest (package.json, Cargo.toml,
  pyproject.toml, go.mod, …) → coding, nothing recognisable → dev — and
  offers two buttons: add that one, or open the settings to pick another;
  `/gemworks` says the same. Finding Node is cross-OS now: after the PATH, a
  login shell on Unix or `where` through cmd.exe on Windows, then the
  installers' places (`%ProgramFiles%\nodejs`, `%LOCALAPPDATA%\Programs\nodejs`,
  nvm-windows, Volta, Homebrew, `/usr/local/bin`); each probe gets ten seconds
  instead of five, since a first run of node.exe behind an antivirus is slow,
  and a start that found no Node is retried after ten seconds instead of a
  minute. (On a fresh Windows machine the start probe failed, the band stayed
  empty since the project had no workflow, and `/gemworks add dev` sat on the
  retries.)

- **gemworks**: the flow picture is drawn from the model, so a way out a
  person may take is a button on every host. The board's flow tab no longer
  carries SVG markup for a surface to show as an image: `BoardData.picture`
  is now the chart's topology (`flowOf`, new in the parser's renderer: the
  states by rank and every edge with its kind, no pixels), the runtime's
  overlay, and the SVG of both. The Claude Code pane paints the first two
  with its own elements on every surface, the terminal included: each rank a
  row of state boxes (the current one in the accent, a final one
  double-framed, a badge for the items standing there), under it the ways
  out of its states one line each, and a way out a person may take now is a
  numbered button whose number is its hotkey. The `flow` row replaces the
  `svg` row and the state list under it; the dsh web board draws the same
  row's SVG, where the same way out takes a click.

- **gemworks**: the flow picture on the board. The flow tab opens on the
  statechart drawn by the parser's renderer, top to bottom for a narrow pane,
  with the runtime laid over it: the current state ringed (held: `paused`),
  each machine-judged way out green or grey for whether its condition holds,
  a badge for the items in a state, and the transition last taken in the
  accent. The bridge sends it as `BoardData.picture`; the Claude Code pane
  draws it through the `Svg` element where the surface has one (desktop,
  editor, phone; the terminal keeps the text list), and the DeepSeek Harness
  web board inlines it — and there a transition a person may take now is
  drawn pressable: a click on it is the board's advance (the Claude Code
  pane's `Svg` is drawn isolated, so its picture takes no clicks; the
  buttons stay in the list under it). The renderer gained `direction:
  "down"` and an `overlay` for this, and lanes now start past the widest
  pill in the band.

- **gemworks**: the board on DeepSeek Harness. In dsh's web GUI the board is a
  tab in the right sidebar, drawn from the same rows the Claude Code board
  draws: five of its six tabs (the sessions tab is Claude Code's transcript
  actions), the presses this host runs — a person's transition, a tick, a
  hold, and the lessons into `tools.geml` from "set as preferred", "allow
  here too" and the add-a-row field — and no button for what it cannot. The
  host half serves `GET /api/gemworks/board` and `POST /api/gemworks/act`
  (`src/hosts/dsh/board.ts`); the browser half is `client.js`, the package's
  `dsh.client` bundle, which opens a file link through dsh's own session API.
  The bundle's supervisor row is now named by path (`./dist/hosts/dsh/plugin.js`)
  instead of the `@geml/gemworks/dsh` subpath, because dsh-client-modules finds
  a package's browser half only for rows named by a bare package name or a
  path. The status builder and the journal timeline moved into
  `src/core/status.ts` and `src/timeline.ts`, shared by the workspace, the
  bridge and the dsh board; the `tools.geml` link of a workflow file at the
  project root no longer names the file as its directory.

- **gemworks**: Codex gets the gate. The package carries a Codex plugin
  manifest (`.codex-plugin/plugin.json`: the same skills, `codex/mcp.json`
  starting `gemworks mcp --host codex`, `codex/hooks.json` running
  `gemworks codex` on SessionStart, UserPromptSubmit, PreToolUse and
  PostToolUse) and the repository's Codex marketplace lists it. With the
  hooks trusted, each event opens the workspace in its own process and
  decides as the Claude Code module does: the stage text reaches the model
  as developer context at the start, after it changes and in the result of
  the call that changed it; a refused call is `permissionDecision: "deny"`
  with the reason; a tool the dictionary has no row for runs as usual;
  default parameters are filled in
  through `updatedInput`; and a shell command whose exit status is evidence
  is wrapped to print `[gemworks exit N]` last, read back after the call —
  Codex's result carries no status. `apply_patch` is Codex's editor: the
  bundled dictionaries bind it to `edit`, and a patch is judged by its
  paths, never scanned as a command line. Host table `codex`: `Bash` runs,
  `apply_patch` writes.

- **gemworks**: the sessions tab's three row actions. A prompt's record learns
  the id of its row in the host's transcript when the host stores it
  (`session.append`, door `prompt`), the export's GEML index carries it, and
  a selected prompt offers 定位 (`$.ui.scroll` to that row — a press is the
  person's own input, which is when a transcript row may move), 从这里拆分
  and 删除. The last two do not touch the record themselves: after a yes in
  the engine's own dialog the plugin submits a prompt that hands the model
  the bundled `split-session` skill (`skills/split-session/`, the one its
  author uses by hand: turns along the active chain, a turn the compaction
  machinery pins stays, the record is backed up under
  `~/.claude/session-split-backups/` and then rewritten with the gap closed,
  the desktop sidebar entry cloned) — 从这里拆分 moves this turn and the
  turns after it, all but the last, into a new session; 删除 moves this one
  turn into a session of its own, so nothing is lost. The plugin now ships
  four skills.

- **gemworks**: the Claude Code shell is the one the interface design settles
  (`docs/design/ui/2026-10-13-gemworks-ui/`). The band above the prompt leads
  with GEML's G mark and ends with the one or two actions the moment needs
  (approve, send back, tick, allow once, resume, retry) and a red pending
  count. The board opens on the inbox — everything only a person can do:
  approvals whose guard holds, variables to tick, a model stuck on one
  refused key, a bridge that is down — then work items
  by stage (with pause and resume), the journal with a "since you left"
  digest, filters and expandable evidence, the flow with its clocks, the
  tools with what a person can change in place and a field to add a row, and
  the session's prompts by stage with an export. A header carries share,
  settings (notifications, what the band shows, the project's default
  workflow, adding a bundled one or importing one from a path, the
  language), upgrade and about. Every word the shell draws comes from one
  table in Chinese, English and Japanese, following the setting or the
  system's locale. New inbox items, refusals and stage changes can raise
  desktop notifications. The bridge gains `import`.

- **gemworks**: a person can hold a work item. `gemworks pause` records a
  `pause` revision (same state and variables, `by=human`): evidence goes on
  being recorded, but no transition is taken — the model's `move` is refused
  and recorded, a person's `advance` is refused, the machine's edges wait —
  until `gemworks resume`, which takes the machine-judged edge that holds by
  then as the person's. Both are person-only commands like `mark`, `unmark`
  and `advance`. The bridge serves `pause`, `resume` and `export` (the
  journal as GEML, a Markdown revision table or JSON; a copy of the workflow
  directory; or a text the shell built — under `.geml/exports/`, absolute
  paths optionally stripped). The flow profile's journal `cause` list and
  `gemworks verify` say so.

- **gemworks**: a work-item switch is handed over on the spot. A main-loop
  tool call's `after` and verb requests carry `delivered`, the `item@rev` whose
  stage the main loop last read; when the answer is on another work item (a
  branch switched, another episode written) the CLI answers `handoff` with the
  item's stage text, and the Claude Code hooks module puts both in that tool
  result: `[gemworks] now on <item> · #<state> (new work item)` or
  `[gemworks] back on <item> · #<state> · rev <n> · <signal ✓/✗>…`. A subagent's
  call asks for no handoff and marks nothing delivered.

- **gemworks**: a strict state has a way out. A command line whose every
  `&&`-chained command only switches the work item — `git switch <branch>`,
  `git switch -c|-C|--create|--force-create <branch> [<start>]`,
  `git checkout -b|-B <branch> [<start>]`, `git checkout <branch>` of an
  existing local branch, `git worktree add [-b|-B <branch>] [--detach] <path>
  [<start>]`, `cd <path>` — is neither refused nor recorded as a deviation in
  any state (`switchesWorkItemOnly`, read by the supervisor and the Claude Code
  fast path, which leaves a bare `git checkout` to the CLI to check). The
  strict refusal names this exit.

- **gemworks**: each work item keeps its workflow. An item with a journal goes
  on under the workflow file its journal head names; a new item starts under
  the project's default (`.geml/gemworks.geml`), which still resolves which item is
  current. `gemworks use` and `/gemworks use` change only the default and no
  longer warn; a journal whose workflow file is gone does not open and says to
  restore the file or move the journal aside. The band, the board's work items
  and `/gemworks` (and `gemworks status`) name an item's workflow when it is not
  the default.

- **gemworks**: evidence expires. A variable whose `source` is a tool, when it
  takes a value other than its default, is stamped with the work item's
  content fingerprint (the revision's `tree`) — under a branch unit the git
  tree of the working content (every file git does not ignore, written from a
  copy of the index; `.geml` and `node_modules` excluded), so a commit changes
  nothing while an edit, a rebase or a pull does; under a file unit the
  episode file's text — and at the start of each operation a value whose
  content has changed returns to its default in one `cause=expire by=signal`
  revision, which the journal reader and `gemworks verify` accept; the auto
  edges are then evaluated. The dev workflow's `tests-pass` and the video
  workflow's `assets-done`, `no-stale` and `rendered` expire so.

- **gemworks**: a sixth `source`, `{ "elapsed": "<ISO 8601 duration>" }` — the
  clock's evidence: true once the current state has been held that long,
  evaluated whenever the work item is opened and at the start of every
  writing operation, beside `tool` evidence's expiry, and returned to false by every transition and rollback that enters a
  state. A guard that reads it is a timeout ("review has waited two hours").

- **gemworks**: a work item that enters a state marked `final` is closed:
  the state has no transition out, `tool` evidence no longer expires there,
  and the band shows ✓ with the state's title; the gate judges by the uses
  the state declares as in any other, and a person's `rollback` reopens the
  work item. The bundled workflows mark their `done` states final.

- **gemworks**: a workflow is one statechart. A workflow declares
  `geml-statechart/v1` alone and holds one `diagram {format=geml-statechart}`
  block — `initial`, `states`, `vars` and `transitions` as that format
  defines them — with the prompt documents and guard `data` blocks it
  references. Gemworks adds no vocabulary to GEML: its keys are the format's
  attributes, the meta key `flow-unit` (`branch`, the default, or
  `file:<glob>`) is the author's metadata to GEML, and the format and
  runtime rules live with Gemworks, in `integrations/gemworks/spec/`; GEML's
  parsers know nothing of Gemworks. On a state it hangs `prompt` (a
  section loaded on entry), `skills` (handed to the host) and `tools` (the
  uses the state declares — `edit`, `test`, `pr`, `deploy-prod`, words the
  author picks); on a variable, `source` — absent, and the model writes it
  with `set`; `{ "tool": "<use>" }`, the success of a call bound to that use;
  `{ "file": "<glob>" }`; `"committed"`, `"pr-open"`, `"pr-merged"`,
  `"ci-success"`; `"human"`, a person's check — and `note`; on a transition,
  `approval: true` and `note`. A variable with a `source` is evidence the
  model cannot write, default `false`. Three kinds of guard, three
  judges: an object (or a `#id` reference) is the machine's and taken on its
  own, at most one such edge without approval per state; a sentence is the
  model's, taken with `move`; `approval: true` is a person's, on the board or
  with `gemworks advance`. The tool dictionary `tools.geml` beside the
  workflow binds uses to this project's tools in its `for` column
  (`Bash(npm test)` → `test`; a `Bash(…)` key is a pattern, `*` any run, the
  longest literal part wins), so the same workflow on a Rust project binds
  `test` to `cargo test` and changes nothing; a use is usable only in the
  states that declare it, and a tool bound to none follows the dictionary's
  learned `allow` and `deny`, or asks. `gemworks check` reports the
  statechart's `statechart-*` codes and then `flow-attr`, `flow-source`,
  `flow-dup-edge`, `flow-auto-ambiguous`, `flow-auto-cycle`, `flow-unit` and
  `flow-tools`. `.geml/context.geml` carries the stage text, the stage and
  the work item's variables (`data {#vars}`), so
  `geml get .geml/context.geml '#vars["tests-pass"]'` reads one value; writes
  go through the verbs. The model's verbs are three — `status`, `move` and
  `set` (`mcp__gemworks__status`… as Claude Code lists them, `gemworks_status`…
  on dsh and pi, bare over `gemworks mcp`) in place of the five `flow_*` tools:
  `status` carries the stage text, and a rollback is a person's (`gemworks
  rollback`). A `Bash(…)` key without `*` matches a prefix of whole words
  (`Bash(wrangler deploy)` takes `wrangler deploy --env x`, not `wrangler
  deployments list`), and `Bash()` every command. A key no row takes runs
  as usual on every host, unasked: whether a command is safe to run is the
  host's permission system's to judge from its arguments, and the dictionary
  only says which use a call is. The bundled workflows and their
  dictionaries are written so; `integrations/gemworks/spec/checks.json` pins
  each static check.

- **gemworks**: a tool call is attributed to the checkout and work item it acts
  in. The Claude Code hooks module reads the directory each call starts in
  (`$.session.cwd()`: the main loop's shell directory, an isolated subagent's
  worktree) and sends it as `cwd` on `before` and `after`; each simple command
  of an `&&` chain runs where the `cd`s before it took the shell, and an Edit,
  Write or NotebookEdit acts in its file's directory. In the session's checkout
  that is the current work item; in another checkout whose project has a
  workflow, that checkout's current work item, whose journal is started only
  when something is recorded in it; anywhere else no work item — nothing is
  recorded and only the person-only refusal applies; where a `cd` leaves the
  directory unknown (`$…`, `~`, `-`), no signal is written. A test run in a
  worktree, or after a `cd` into one, no longer flips the session's
  `tests-pass`. The band and the main loop's stage text stay the session's
  work item's; a subagent gets its own work item's. Journals live in the main
  working tree's `.geml/journals/` (its copy of the project directory), shared
  by every checkout of the repository, their locks beside them; a project
  outside git keeps its own, and `.geml/context.geml` stays per checkout.
  Under a `file:` unit a command signal goes to the file its command names — a
  check of `episodes/ep02.geml` is ep02's even when ep03 was written last — and
  nowhere when it names several.

- **gemworks**: the agent runtime is renamed for the product it now serves —
  `integrations/geml-agent-runtime` → `integrations/gemworks`, npm `@geml/agent-runtime` →
  `@geml/gemworks` (still unpublished), CLI `geml-agent` → `gemworks`, and the `geml-agent/v1`
  vocabulary is gone — a workflow declares `geml-statechart/v1`, and the dsh tools take the
  `flow_` prefix; the ledger is called the journal. Visible to anyone who tried the branch: the environment variables are
  `GEMWORKS_STATECHART`, `GEMWORKS_VISIBILITY` and `GEMWORKS_JOURNAL_DIR`, the DeepSeek Harness
  config key is `journalDir`, journals live under a `gemworks` directory, and pi agent session
  entries are `gemworks/snapshot`. Journals written under the old names are not read.

- **gemworks**: one supervisor, two hosts. Every gate decision moves into
  `src/core/supervisor.ts`, which knows nothing about its host; `src/hosts/dsh/`
  keeps the Cordis plugin and `src/hosts/pi/` adds a pi agent extension, and each is now
  an `exports` subpath (`@geml/gemworks/dsh`, `/pi`) so an install with one
  harness never resolves the other's packages — both host families are optional
  peers. On pi agent, the journal is written twice: to the same `.geml` file, and to one
  session entry per block, which is what lets a forked session inherit the chain
  (a file cannot express a tree). Two gates are weaker there and both are
  documented: the `to` enum names every target in the statechart because a pi agent tool
  cannot be re-registered mid-session, and the state instruction plus snapshot
  refresh once per user turn rather than once per step.

- **gemworks**: `gemworks run` starts dsh with the bundle in place. Publishing is blocked
  on a parser release that carries `geml-statechart/v1`: the package carries `@geml/geml`
  as a `file:` dependency until then.

- **gemworks**: the DeepSeek Harness plugin lands — per-state tool restriction and a
  monotonic guard, the three `flow_*` tools regenerated on every state change, the
  state's instruction and a few-hundred-byte snapshot injected per step, `pause`/`final`
  concluding the turn, `rollback-on-error`, and a blind-appended hash-chained journal that
  resume reads back only after verifying it.

- **gemworks**: a new package, `integrations/gemworks` (npm `@geml/gemworks`, not yet published), beside `integrations/dsh-plugin`, which stays its own package, `@geml/dsh-plugin`. `gemworks check|snapshot|verify|export|init` CLI. Design: `docs/design/specs/2026-09-14-geml-agent-runtime-design.md`.
