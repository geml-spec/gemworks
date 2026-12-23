# Gemworks

**A self-evolving visual companion that makes your coding agent actually learn from you.**

No need to install another IDE—just plug it straight into the Claude Code, Antigravity, Codex, Cursor,
or MCP client you're using. This lightweight plugin keeps progress, cross-session decisions, and versioned
artifacts at a glance. As you work, it surfaces corrections only at the step they matter—without
turning `CLAUDE.md` or `AGENTS.md` into a junk drawer—grows your workflow on its own, and lets you
lock any habit into a hard guardrail with one click. And most importantly, it all runs locally—I
know, local-first is what makes you feel truly in control.

English | [中文](https://github.com/geml-spec/gemworks/blob/main/README.zh.md)

## What you see once it's installed

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/overview.png" width="620" alt="The band above the prompt and the board on the right"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/items.png" width="320" alt="The board's Work items tab"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/flow.png" width="320" alt="The board's Flow tab"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/artifacts.png" width="320" alt="The board's Artifacts tab"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/sessions.png" width="320" alt="The board's Session tab"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/tools.png" width="320" alt="The board's Tools tab"></td>
  </tr>
  <tr>
    <td align="center"><sub>The band above the prompt, the board on the right</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>Work items: where each piece of work stands, what it still needs</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>Flow: the pitfall each step guards against, its practices</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>Artifacts: the files, pages and links you made, by date</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>Session: what was asked in each turn, what was done</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>Tools: which tools ran these two days, and how often</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
  </tr>
</table>

- **One line above the prompt**: what you're working on, which step it has reached, what is waiting
  for you to decide, and what the model will do next. When a decision is yours, the options are buttons;
  you can also just type your answer.

  <img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/band.png" width="560" alt="The band above the prompt">

- **A board** with five tabs:
  - **Session**: every session in this project, what was asked in each turn and what was done.
  - **Work items**: where each piece of work stands and what it still needs.
  - **Artifacts**: the files, commits, pages and links you made, listed by version, one click to open.
  - **Flow**: the steps of each flow, the pitfall each step guards against, and the practices attached to it.
  - **Tools**: which tools ran these two days and how often, and which outward actions (push, publish and the like) you let run unasked; with a workflow, you can also classify a tool to limit which step may use it.
- **How much it has learned, and how many proposals wait**: when it learns something from your
  corrections, this line tells you.

## Three scenes

**Several sessions open at once.** Before: every new session needs the progress explained again,
and what you decided in A, B doesn't know. With it: what you decide is shared by every session and
comes along with each prompt; the board shows at a glance where each piece of work stands.

**One project over several weeks.** Before: a mistake you corrected comes back, and CLAUDE.md keeps
growing. With it: one correction becomes a practice, attached to the step it belongs to and brought up
only when work reaches that step; when the same kind of correction keeps coming, it proposes adding a step to the flow.

**Writing, making content, doing research.** Before: drafts in several versions, images and links scattered
everywhere. With it: everything each piece of work produces goes into the Artifacts tab, listed by version,
so the latest is easy to find.

## Install

You need Node 22 or later (check with `node --version`).

In Claude Code's prompt (Claude Code 2.1.275 or later), enter these one line at a time:

```text
/plugin marketplace add geml-spec/geml
/plugin install gemworks --marketplace geml-spec/gemworks
```

The first line adds GEML's plugin marketplace: gemworks uses the geml plugin from it, which comes along
when you install. The second adds gemworks' marketplace and installs it; choose a scope when asked.

After installing, read the last line of the install summary: `Plugin is now active.` means you can use it
right away. If a reload is needed, Claude Code runs `/reload-plugins` for you; if it warns that the reload
would invalidate the prompt cache, type `/reload-plugins --force` yourself.

On its first start it reads this project's earlier sessions in the background, and the band shows
"Getting to know this project's earlier sessions (3/120) — kept only on this machine, in .geml/".
Once it's done, the board shows your earlier sessions and artifacts.

In Antigravity (its app, CLI and IDE share one install), run this once in a terminal:

```sh
agy plugin install https://github.com/geml-spec/gemworks/tree/plugin
```

The Antigravity plugin is this repository's `plugin` branch, not `main`. `main` holds the sources, without the
built `dist/` the plugin's hooks and MCP server run; at each release CI builds the plugin and commits it to `plugin`.
Install from the address above, which names that branch.

Once it's installed, the board opens beside a conversation at its first message; the main window's "…" menu
under Plugins → gemworks opens it too. To update, run the same command again, then restart Antigravity for the new
version to take effect.

In Codex (its desktop app and CLI share one install), run these in a terminal; you need the Codex CLI and npm:

```sh
codex plugin marketplace add geml-spec/gemworks
codex plugin add gemworks@gemworks
```

Then run `codex` once in a terminal, and when it says "Hooks need review", choose "Trust all and continue". Hooks
you haven't trusted are skipped: turns don't carry the progress and practices, and your rules hold no calls. Codex
trusts the plugin as it was at that moment, so trust it again after every update.

In the desktop app you open the board yourself: once a conversation has sent its first message, pick Gemworks from
the side panel's "…", and it opens as a tab beside that conversation, once for each conversation. If Gemworks isn't
there after an install or an update, quit Codex completely, from the tray too, and start it again. The CLI can't draw
the board; it has the GEML board page described below.

## How flows grow

It comes with ten starter flows: **design**, **feature**, **bugfix**, **optimize**, **incident**, **review**,
**research**, **refactor**, **docs** and **analysis**. Each step says which pitfall it guards against.
One step of **feature**, for instance, is "Approach: a mockup where there is a screen, the approach where there isn't; you've seen it and said yes", against "building
something that isn't what you wanted, the costliest thing to redo".

As you work, the flows grow, and shrink too:

1. You correct the model once, or a turn costs you something: a redo, a failed test, you saying it isn't fixed.
2. It records a **practice**, attached to that step, and brings it up the next time work reaches it.
3. When the same kind of correction keeps coming, it **proposes** a new step for the flow; when several
   pieces of work fit no flow, a new kind of work; when a flow's steps still carry names gemworks has since
   changed, or names hard to make sense of, new words for them; when a step was skipped in 4 of a flow's last 5, taking
   it out. Nothing changes unless you agree.
4. When a practice must be kept, press "Make it a rule": until that step is met, the calls it covers are refused.

Practices sit in three layers: your **personal** ones follow you into every project, the **project**'s stay
with this project, and "Share with the team" writes one into the repository's `.gemworks/`, so your teammates
get it once you commit it. Another project's `.gemworks/`, or a flow file exported from one, can be imported
as a reference; its steps are proposed to you on the Flow tab.

## Privacy and where your data stays

- Gemworks collects nothing for itself: no telemetry, no account, no server of its own. What leaves your machine, and
  where it goes, is listed under "What it sends, and where" below.
- The record, the practices and the artifacts live in the `.geml/` folder of the project's main checkout,
  on your own machine.
- To learn from your corrections, a small model reads each of your prompts. It runs on your own
  Claude Code account, with no third party in between. This is on by default; to turn it off, switch off
  "Propose practices and flow steps from your corrections" in the board's settings, and your prompts are no longer read.
- Every tool call you make passes through it, but whenever it fails itself, it lets the call through:
  it never holds you up.

## What the plugin runs, sends and changes

The Claude Code plugin is a hooks module (`hooks/register.tsx`) and the program it runs,
`dist/gemworks.mjs`, which is this package's own code, built and shipped in the plugin. It downloads nothing and
installs nothing.

**Programs it runs.** Each is started from a list of arguments with a time limit, not through a shell. The hooks
module starts them with `process.run`; each item below says which program it is and why it runs.
- `node`, version 22 or later. To find it, the plugin runs `node --version` on the Node binaries in PATH, in nvm's
  folder and in Program Files. Then it runs `node dist/gemworks.mjs hook`: one process stays open for the session,
  and some requests start their own. That program reads and writes the project's `.geml/` folder.
- `git`, to read the project: `rev-parse`, `status`, `symbolic-ref`, `for-each-ref`, `merge-base`, `show`,
  `worktree list`. It uses them to tell which checkout and work item a call belongs to, and which commits a work item
  made. To fingerprint the working tree, it runs `git add -A` and `git write-tree` against a temporary copy of the
  index. That adds objects to `.git/objects`. It never changes your index, branches or files.
- `gh`, when it is installed and signed in, to read GitHub: `gh pr list` and `gh run list` for the board's pull
  requests and checks. `gh pr comment --body <text>` runs only when you choose to send an export to the branch's pull
  request and confirm a dialog that says the comment will be public.
- To open a file, a folder or a page you asked for: `open` on macOS, `xdg-open` on Linux, and on Windows PowerShell's
  `Start-Process` with the path in an environment variable. On Windows, `reg query` also reads which browser is the
  default.
- The screenshot button: `screencapture -i -c` on macOS, `explorer.exe ms-screenclip:` on Windows, and on Linux the
  first of `flameshot`, `gnome-screenshot` and `spectacle` that is installed.

**What it sends, and where.** Gemworks has no server of its own.
- Besides the model calls below, data leaves the hooks module only through `process.run`, which starts the programs
  listed under "Programs it runs" from an argument list built at run time, so the directory cannot read it as fixed
  text. What `fs.read` reads from files and what `session.messages` reads from the conversation go to
  `dist/gemworks.mjs` on your machine over standard input; of those programs only `gh pr comment` takes any of it off
  the machine, and only the export you chose and confirmed.
- Model calls on your own Claude Code account. They label a prompt, judge whether a turn left a question open, read
  your prompts for corrections and propose practices and flow steps from them, and name the flows. Each call carries
  the prompt or the answer text it is about. Reading your corrections is on by default; to turn it off, see "Privacy and
  where your data stays". The background critique runs as subagents of the session, at most 1M tokens a project a day,
  and can be switched off in the board's settings.
- GitHub, through `gh`, as above.
- A visual page you open in a browser loads its icon font from `cdn.jsdelivr.net`.

**What it reads, and where that goes.**
- Files: the project's `.geml/` folder (session logs, proposals, rules, flows, the context file), the repository's
  `.gemworks/` (the team's flows and rules), the session exports it offers to continue from, a file or folder you name
  to import flows or references from, and the plugin's own flows, `CHANGELOG.md` and `.claude-plugin/plugin.json`.
- The conversation: the images and documents you attach to a prompt, kept among the work item's artifacts in
  `.geml/`; and, when the app starts a session from another one (a rewind, a fork), the text of your prompts, to tell
  which session's record carries on.
- Where it goes: to `dist/gemworks.mjs`, the program it runs on your machine, over standard input. That program
  writes `.geml/`, and goes on the network only through `gh pr list` and `gh run list`, which send GitHub the
  repository and branch they ask about. Of the programs above, only `gh pr comment` takes what was read off the
  machine: the export you chose to post and confirmed. `git` and the openers get paths and commit ranges, never a
  file's contents. Read text also reaches prompts on your own Claude Code account, as the next paragraph lists.

**What it puts in prompts.**
- Sections at the end of the system prompt: how to report work items and artifacts, how to ask you something, and
  the steps of the project's flows.
- Reminders before your prompt: the work items on the way, the current step and its practices, a critique that is
  due, a question that was left open, and once per project an offer to move Claude Code's memory onto the steps.
- A button you press on the band or the board sends its words in your name, such as an answer, the text of a step,
  or the steps for splitting a session; it shows in the transcript as yours. Where Claude Code will not send it,
  over a remote connection for one, the words wait in the prompt box for you to press Enter. A draft you add to,
  such as "continue from session …" or a brief, goes in the prompt box.
- It runs no slash command itself. After the plugin was updated, the band's or the board's reload button puts
  `/reload-plugins` in the prompt box for you to run.
- At the end of a turn that changed files and reported no work item, it asks the model once to report one.

**What it changes.**
- Tool calls: it changes a tool's input in one case only. When the project's tool dictionary (`.geml/tools.geml`)
  gives a default for a parameter of that tool and the model left it out, the default is filled in. It refuses a call
  in two cases only: a rule you made holds it until the
  step that rule needs is met, or the call does something outward (`git push`, `gh`, `npm publish`, a deploy) that you
  have not let through, and it asks you first. When its own check fails, it lets the call through.
- Files: the project's `.geml/` folder (record, practices, artifacts, proposals, rules, exports, work items' briefs, the board page,
  visual pages); `.gemworks/` in the repository only when you promote a flow or a rule to the team, and committing it
  is up to you; `~/.gemworks/exports` when you export a session there; Claude Code's memory files for this project,
  only when you edit or delete a memory on the board (the old copy goes to gemworks's trash first); the session's
  transcript file, only when you run the split-session skill on it.
- Hooks: `tool.call` notes which tools are used and holds a call as above; gemworks's own tools answer there.
  `prompt.compose` and `prompt.submit` add the text above. `classic.Stop` asks once for a missing report.
  `agent.spawn` and `turn.complete` count the critique's subagents and their cost, and pass the event on unchanged.
  `session.append` notes the id of your prompt's row. A hook after a `Bash` call reads the command to notice a
  commit or a reload of this plugin. `ui.render` draws the line above the prompt and the board, and leaves
  AskUserQuestion alone. `command.run` answers `/gemworks`. `session.start`, `.end` and `.compact` load and
  save the session's state.
- Build, start-up, settings and instructions files: it edits two kinds, each only as said here. Claude Code's memory
  files for this project are instructions Claude Code loads; it changes one only when you edit or delete that memory
  on the board. `.geml/sessions/.gitignore` is a settings file git obeys; it writes one, holding `*`, when that
  folder has none, so the session logs stay out of git on every branch. It writes no other such file (no CLAUDE.md,
  no settings.json, no build or start-up script). Its other writes are its own data in the folders listed above;
  their paths start from the project's folder and the home folder, found when it runs, so they cannot be written as
  fixed text.
- Environment variables it reads: `HOME`, `USERPROFILE`, `LOCALAPPDATA`, `ProgramFiles` and `NVM_SYMLINK` to find
  Node and the home folder, and `LANG` for the language. It reads no keys or tokens.

## Other hosts

You don't need Claude Code to use it. What each host gets differs:

| | Workbench | Progress, artifacts, practices | Progress and practices in every turn | A small model learns from corrections |
|---|---|---|---|---|
| Claude Code | One line above the prompt + the board | Yes | Yes | Yes |
| Antigravity | The board beside the conversation, the same as Claude Code's | Yes | Yes | No; the model records practices itself |
| Pi | One line above the editor; `/gemworks` opens the board | Yes | Yes | Yes (your current model) |
| DeepSeek Harness | The web side panel | Yes | Yes | Not yet; the model records practices itself |
| Codex | Desktop app: the board beside the conversation, the same as Claude Code's; CLI: a GEML board page | Yes | Yes | No; the model records practices itself |
| Cursor | A GEML board page | Yes | Yes, with the turn's first tool result | No; the model records practices itself |
| Qwen Code | A GEML board page | Yes | Yes | No; the model records practices itself |
| OpenCode | A GEML board page | Yes | Yes | No; the model records practices itself |
| Devin (formerly Windsurf) | A GEML board page | Yes | Yes | No; the model records practices itself |
| TRAE | A GEML board page | Yes | Yes | No; the model records practices itself |
| Kiro | A GEML board page | Yes | Yes | No; the model records practices itself |
| Other MCP hosts | A GEML board page | Yes | Only when the model calls its tools | No; the model records practices itself |

"Make it a rule", proposals to take a step out, and importing a reference are on Claude Code, Antigravity and Codex's
desktop app, which share one board; the other hosts don't have them yet.

**A GEML board page**: every turn rewrites `.geml/board.geml` in your project, with what waits for you,
the work items, the artifacts, the flows, and what other sessions decided. Open it in a VS Code–style editor
(Cursor and Antigravity IDE work too) with the GEML extension for a side preview that refreshes whenever the
file changes, or in Chrome's GEML Viewer, which you refresh by hand. The page has no buttons: answer what
waits for you in the chat.

How to install on each host: [docs/hosts.md](https://github.com/geml-spec/gemworks/blob/main/docs/hosts.md).

## When no step may be skipped: strict flows

The starter flows remind; they don't stop anything, except at the steps you've made a rule.
Some work has to go in order: no claiming it's done without a real test run, no release without your
approval. For that, add a **strict flow**: the model can only move forward stage by stage, and a tool that
doesn't belong to the current stage is refused, with the reason given to the model.

Four come bundled; pick one:

| Flow | Stages | What it holds |
|---|---|---|
| `coding` | Explore → Plan → Implement → Verify → Review | No editing files before there is a plan; no claiming it's done without a real test result; you approve the end |
| `dev` | Build → Review → Deploy → Release | Release needs your approval |
| `matter` | Noted → Deciding → Doing → Checking | Starting and accepting both need your nod |
| `video` | Script → Assets → Cut → Render → Review → Publish | Each stage finishes before the next |

**To add one**: type `/gemworks add coding` in the prompt (or the name of the one you want).
It copies that flow into the project's `.geml/workflows/`. If the project has no strict flow yet,
it becomes the default, and new work items follow it.

**To decide which tools it limits**: which tool counts as "editing files" and which as "running tests"
is written in `.geml/tools.geml`. The bundled one is already filled in for Claude Code's tools: `Edit` and
`Write` count as editing files, `Bash(npm test)` as running tests. To change it, open the board's Tools tab
and edit it there. A tool that isn't listed is never refused.

To change the stages or their order, or to write your own: [docs/advanced.md](https://github.com/geml-spec/gemworks/blob/main/docs/advanced.md);
the other three are described in [docs/workflows.md](https://github.com/geml-spec/gemworks/blob/main/docs/workflows.md).

## Command line · development · license

- **Command line**: `gemworks` (short: `gwx`) shows the state, moves stages and exports the record from a terminal; see [docs/cli.md](https://github.com/geml-spec/gemworks/blob/main/docs/cli.md).
- **Development**: the project layout and how to build and test it; see [docs/development.md](https://github.com/geml-spec/gemworks/blob/main/docs/development.md).
  What each part does, where it is built and why: [docs/design.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/design.zh.md) (in Chinese).
- **License**: AGPL-3.0-only. Using it asks nothing of you; if you change the code and distribute it,
  or let others use your changed version over a network, publish your changed source under the AGPL.
