# Gemworks

A workbench beside your agent conversation: it keeps your artifacts in order, sums up what you've learned,
remembers your decisions, and lets your workflow grow. Everything stays on your machine.

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/items.png" width="320" alt="The board's Work items tab"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/flow.png" width="320" alt="The board's Flow tab"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/en/artifacts.png" width="320" alt="The board's Artifacts tab"></td>
  </tr>
  <tr>
    <td align="center"><sub>Work items: where each piece of work stands, what it still needs</sub></td>
    <td align="center"><sub>Flow: the pitfall each step guards against, its practices</sub></td>
    <td align="center"><sub>Artifacts: the files, pages and links you made, by date</sub></td>
  </tr>
</table>

## What you get in Antigravity

- **The Gemworks board beside the conversation.** It opens by itself when a conversation sends its first message
  after Antigravity starts; closed, it stays closed until the next start. To open it yourself, use the main window's
  "…" menu under Plugins → gemworks, or ask the agent to open the Gemworks panel. What waits for you is on top with
  its buttons, then the sessions, work items, artifacts, flows and tools tabs. A button such as an answer or "Done"
  says it in the conversation for you.
- **Work items and their steps.** The agent reports each piece of work (a feature, a bugfix, a design…) and the
  step of its flow it has reached; the board shows where each one stands and what it still needs.
- **Practices at the step they matter.** What the project has learned is kept on the step it belongs to and comes
  back to the agent when work reaches that step. "Make it a rule" beside a practice turns it into a rule that the
  plugin's hooks hold before a call runs.
- **Decisions shared across sessions.** Each prompt carries what your other sessions on the same project decided
  since, whichever branch, worktree or tool they ran in.
- **Artifacts by version.** The files, pages and links each work item made, listed by date.

## Requirements

Node.js 22 or later on your PATH (check with `node --version`): the plugin's hooks and its MCP server run
`node`. Without it they do not start, and Antigravity carries on without them.

## Install

```sh
agy plugin install https://github.com/geml-spec/gemworks/tree/plugin
```

The App, the CLI and the IDE share the plugin. To update, run the same command again, then restart Antigravity for the
new version to take effect.

## Where your data stays

Gemworks collects nothing for itself: no telemetry, no account, no server of its own. The record, the practices
and the artifacts live in the `.geml/` folder of the project's main checkout. The plugin reads the project with
`git`; with the GitHub CLI installed and signed in, it reads the branch's pull requests and checks with `gh pr list`
and `gh run list`. Every program it runs, what it reads and what it writes are listed in
[What the plugin runs, sends and changes](https://github.com/geml-spec/gemworks#what-the-plugin-runs-sends-and-changes).

## Not in Antigravity yet

The corrections ledger and the background critique (they need Claude Code's small model and subagents), and
tidying or splitting a conversation.

## More

- [The full README](https://github.com/geml-spec/gemworks#readme) and [installing on other hosts](https://github.com/geml-spec/gemworks/blob/main/docs/hosts.md)
- License: AGPL-3.0-only
