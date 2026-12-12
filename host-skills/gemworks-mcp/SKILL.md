---
name: gemworks-mcp
description: >-
  Work inside a project's Gemworks workflow through the gemworks MCP server
  (tools status, move, set, and the work loop's work, practice, propose,
  answer, ask, artifact, brief, note). Use when those tools are connected or the
  project has a .geml/ directory: read status every turn, report the turn's
  work items, let status read PR, CI and file evidence, and move the workflow
  only along its transitions.
---

# Gemworks over MCP

A project's workflow is one file, `.geml/workflows/<name>.geml` in the
project's main checkout (a worktree shares it): a
`diagram {format=geml-statechart}` block and the texts of its stages. The
stage it is in, and what that stage asks of you, is in the checkout's own
`.geml/context.geml` — the `text {#current}` block.

**Every turn, before anything else, read the stage** — call `status`, or run
`geml get .geml/context.geml '#current'`. Your host has no channel that hands
it to you. (In Claude Code the Gemworks plugin delivers it itself, and so do
the plugin's hooks on Codex once a person has trusted them; there you
need not read it.)

- `status` says where the workflow stands: the work item (usually the branch), the state, every variable with where it reads from, each transition out with whether its guard holds, and the stage text. It reads git, gh and the file variables afresh before it answers, so call it after you push, open a PR or write what the stage needs.
- A variable with a source (`tool:<use>`, `file:<glob>`, `git:<fact>`, `human`) is evidence: not yours to `set`. Over MCP this host shows Gemworks no tool calls, so `tool` evidence (a test run's or a deploy's exit status) is never written here and nothing is refused: tell the person what you ran and what it printed, so they can tick a `human` variable the guard accepts, or approve the transition. (Codex with the plugin's hooks trusted is the exception: there a call is judged and its exit status recorded as on Claude Code, and a line `[gemworks exit N]` at the end of a command's output is that record, not something to act on.)
- `move` takes a transition whose guard is a sentence you judge, or one with no guard. A machine-judged transition is taken on its own when its guard holds; one that needs a person is theirs — ask them to approve it on the Gemworks board or with `gemworks advance <state>` in their own terminal. A guard holds for a person's `gemworks advance` just as it does for you.
- `set` records the variables without a source, by name; a value of the wrong type writes nothing.
- `gemworks mark`, `gemworks unmark` and `gemworks advance` are a person's commands. Never run them yourself: over MCP nothing refuses them, and the journal would credit a person with it.
- The tool dictionary `.geml/tools.geml`, one for the project's workflows, binds each use a state declares to this project's tools, and a use is usable only in the states that declare it. Over MCP nothing refuses a tool for you: check the stage with `status` before you run one the stage does not list.

## The work loop

It needs no workflow file. Beside a host with hooks (Codex, Antigravity) the
plugin hands you its lines beside each prompt; on any other host `status` is
where you read them, so call it every turn:

- `status` lists the work items on the way by id and the practices of the step your item stands at: follow them.
- Before a turn ends, report the work items it was about with `work` (update one on the way by its id). A step the person judges is met only with their own words in `said`. A step that lists a checklist is asked one thing at a time; record each answer in `answered`. What has to hold for the item to be accepted goes line by line in `accepted`, each with its own evidence and the environment the check really ran in (`unit`, `stub`, `local`, `production`): the weaker one when in doubt.
- When a turn paid a price, or the person said how they want something done, record it with `practice` on the step it belongs to. When the same thing keeps being done at the same place, `propose` a step or a new kind of work; the person answers in the conversation, and you carry out their answer with `answer`, their words in `said`.
- When the turn ends asking the person to decide, ask it in your reply and register it with `ask`. Record with `artifact` a link or a generated file the work made that is not a file you wrote.
- Before handing a work item to a new session, take its brief with `brief` and pass it on whole rather than writing one yourself.
- The person follows all of it on the Gemworks board, `.geml/board.geml` in the main checkout: a GEML page that every record rewrites.

Registering the server (stdio), in the host's MCP configuration:

```text
command: npx
args:    -y gemworks mcp --host <host>
```
