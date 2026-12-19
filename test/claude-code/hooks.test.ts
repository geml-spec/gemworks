// The hooks module under the engine's own test host. A scripted bridge
// answers `process.run`; nothing here touches a disk or starts a process.
import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

const ROOT = '/work/app'
/** The home directory the test's environment names. */
const HOME = '/home/me'
const BAND = { hasSurvey: false, isWorking: false, maxRows: 4, bodyColumns: 120, scroll: { offset: 0, bodyRows: 4 }, view: {} }
const PANE = { title: 'Gemworks', isFocused: true, bodyColumns: 80, placement: 'dock' as const, scroll: { offset: 0, bodyRows: 30 }, view: {} }

/** A prompt's context without the standing instructions a conversation's first prompt carries (tested on their own): undefined when nothing else is there. */
const sans = (ctx: readonly string[] | undefined): readonly string[] | undefined => {
  if (ctx === undefined) return undefined
  const rest = ctx.filter((s) => !s.startsWith('Gemworks: '))
  return rest.length === 0 ? undefined : rest
}
const COMPOSER = { kind: 'composer' as const }

/** The prompt box: what the module's presses put in it, in order. The module sends no prompt of its own; the person's Enter does (`send`). */
function promptBox(on: On): string[] {
  const filled: string[] = []
  on('prompt.fill', ($, e) => { filled.push(e.text); return { isFilled: true, box: { text: e.text, cursor: e.text.length } } })
  return filled
}
/** The engine's answer to a prompt, keeping the ones the board's presses sent as the person's own (handOn), in order. */
function pressSends(on: On): string[] {
  const sent: string[] = []
  on('prompt.submit', ($, e) => { if ((e.origin as { kind: string }).kind === 'plugin') sent.push(e.text); return { text: e.text } })
  return sent
}
/** A press's prompt entering the conversation as its turn starts: the row the host stores for it. */
const PRESSED = { kind: 'plugin' as const, name: 'gemworks', asUser: true as const }
const enters = ($: Engine, text: string | undefined, uuid = 'pressed-1') =>
  $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text: text ?? '' }] }, door: 'prompt', origin: PRESSED, uuid })
/** The person's Enter on what a press put in the box, as it stood. */
const send = ($: Engine, text: string | undefined) => $.prompt.submit({ text: text ?? '', wait: false, origin: COMPOSER })
const PRESENTATION = { isFullscreen: true, columns: 160 }

/** A three-state workflow: build → review on the machine's judgement (tests-pass and pr-open), review → done on the model's or a person's. */
const USES: Record<string, string[]> = { build: ['edit', 'test'], review: [], done: [] }
const NEXT = (vars: Record<string, boolean>): Record<string, unknown[]> => {
  const missing = ['tests-pass', 'pr-open'].filter((v) => vars[v] !== true)
  return {
    build: [{ name: 'build→review', to: 'review', judge: 'machine', approval: false, guard: 'tests-pass and pr-open', reads: ['tests-pass', 'pr-open'], missing, holds: missing.length === 0, note: '', label: 'review', toFinal: false, toStart: false }],
    review: [{ name: 'review→done', to: 'done', judge: 'model', approval: false, reads: [], missing: [], holds: true, note: '', label: 'done', toFinal: true, toStart: false }],
    done: [],
  }
}
/** review → done as an approval edge that holds once the tests passed: what the inbox and the band act on. */
const APPROVAL = (vars: Record<string, boolean>) => ({ name: 'review→done', to: 'done', judge: 'machine', approval: true, guard: 'tests-pass', reads: ['tests-pass'], missing: vars['tests-pass'] === true ? [] : ['tests-pass'], holds: vars['tests-pass'] === true, note: '', label: '通过', toFinal: true, toStart: false })
/** The dictionary, as the policy and the board carry it. */
const ROWS = [
  { tool: 'Read', allow: ['*'], deny: [], default: false, row: 1 },
  { tool: 'Grep', allow: ['*'], deny: [], default: false, row: 2 },
  { tool: 'Bash(ls)', allow: ['*'], deny: [], default: false, row: 3 },
  { tool: 'Edit', for: 'edit', allow: [], deny: [], default: true, row: 4 },
  { tool: 'Write', for: 'edit', allow: [], deny: [], default: false, row: 5 },
  { tool: 'Bash(npm test)', for: 'test', allow: [], deny: [], default: true, row: 6 },
  { tool: 'Bash(wrangler deploy)', for: 'deploy', allow: [], deny: [], default: true, row: 7 },
]

type Req = { op: string; [key: string]: unknown }

/** A path as the engine hands it to a hook, read back as the POSIX path the test named: on Windows /work/app arrives as C:\work\app. */
const posix = (p: string): string => p.replace(/^[A-Za-z]:/, '').split('\\').join('/')

/** Another session's export, as logExport writes it: two turns, the first prompt `first`. */
const SESSION_EXPORT = (id: string, first: string): string => `=== meta\ntitle = "会话 ${id}"\n===\n\n=== data {#session format=json}\n${JSON.stringify({ session: id, host: 'claude-code', started: '2026-12-01T00:00:00Z', last: '2026-12-01T01:00:00Z', turns: [{ turn: 1, at: '2026-12-01T00:00:00Z', decisions: [] }, { turn: 2, at: '2026-12-01T01:00:00Z', decisions: [] }] }, null, 2)}\n===\n\n=== text {#prompt-1}\n${first}\n===\n\n=== text {#answer-1}\n好的\n===\n\n=== text {#prompt-2}\n继续\n===\n`

/** A project as the bridge would report it, and the bridge itself, scripted. */
function world(on: On) {
  const w = {
    sent: [] as Req[],
    registered: [] as string[],
    state: 'build',
    rev: 0,
    vars: { 'tests-pass': false, 'pr-open': true } as Record<string, boolean>,
    node: true,
    bridge: true,
    /** With the bridge down, why its spawn fails (a timeout unless set). */
    bridgeDeny: null as string | null,
    /** When set, `process.run` of the bridge answers this raw stdout, exit code and stderr. */
    raw: null as { stdout: string; exitCode: number; stderr: string } | null,
    /** When false, the project has no workflow: every answer is the quiet problem shell, and no board. */
    workflow: true,
    /** What the made op answers: every artifact the project's work made (全部产物). */
    made: { entries: [] } as { entries: { item: string; kind: string; name: string; open: string; versions: number; version: string; at: string }[] },
    /** Tools the engine refuses to register, by name, with the refusal. */
    refuse: {} as Record<string, string>,
    /** How many times the board pane was opened. */
    opened: 0,
    /** The panes closed, by id. */
    closed: [] as string[],
    /** When set, the bridge answers every request as the CLI answers one that threw: an error with no shell. */
    error: null as string | null,
    /** The to-do count refresh and board answers carry; null when the work item is no media entry. */
    todo: null as { item: string; state: string; count: number } | null,
    /** The directory `$.session.cwd()` answers: the loop making the next call stands there. */
    cwd: ROOT,
    /** The `.git` entries `$.fs.stat` finds, by path; every other path is missing. */
    gitEntries: new Set<string>(),
    /** When set, an `after` the bridge is sent answers this other work item's new stage text as well. */
    routed: null as { item: string; context: string } | null,
    /** The session's current work item, as git would say after a branch switch. */
    item: 'feat/x',
    /** The directory of the project's session logs the attention answer names; null, none. */
    sessionsDir: null as string | null,
    /** Files the module wrote or a test laid down, by path. */
    files: new Map<string, string>(),
    /** The paths the module wrote itself (fs.write), in order. */
    writes: [] as string[],
    /** When a file listed was last written, by path: 0 unless set. */
    mtimes: new Map<string, number>(),
    /** The open pull requests the attention answer carries. */
    prs: [] as { number: number; branch: string; green: boolean; failing: string[] }[],
    /** The local branches ahead of their upstream the attention answer carries. */
    ahead: [] as { branch: string; ahead: number; newestAt?: string }[],
    /** The lists the attention answer says the repository could not be asked for (git or gh failed). */
    unread: [] as ('ahead' | 'prs')[],
    /** The other work items the board lists, beside the current one. */
    items: [] as Record<string, unknown>[],
    /** While set, an `after` request is held until it settles: a bridge slow to answer. */
    hold: null as Promise<void> | null,
    /** A board op held until it resolves; `boardless`: the board op answers with no board. */
    holdBoard: null as Promise<void> | null,
    /** The version the plugin's folder holds, as the CLI reports it; `manifest`, the one the module reads at its start. */
    synced: null as string | null,
    manifest: null as string | null,
    /** The transcripts backfill-list names, and what backfill-one answers for each file (a string fails it). */
    transcripts: [] as { file: string; id: string; size: number }[],
    /** The prompt rows this session's transcript holds (turn-ids); null, no transcript. */
    turnIds: null as string[] | null,
    /** Answers for the next turn-ids calls, one each, before `turnIds` stands in: a transcript that changes between two reads. */
    turnIdsQueue: [] as (string[] | null)[],
    /** A version bumped in the checkout and not committed, as attention reports it. */
    bump: null as { version: string; path: string } | null,
    backfills: new Map<string, Record<string, unknown> | string>(),
    boardless: false,
    /** The work items that have a journal: a handoff to one of them is a return, to any other a new item. */
    journals: new Set(['feat/x']),
    /** When set, review → done needs a person (APPROVAL). */
    approval: false,
    /** Whether a person holds the work item. */
    paused: false,
    /** The journal's timeline as the board carries it. */
    timeline: [] as unknown[],
    /** The lessons the bridge was asked to learn, the store, the notifications and the copies, as the hooks module sent them. */
    lessons: [] as unknown[],
    /** When set, the status answer carries these practices, as the CLI's does. */
    practices: null as { list: Record<string, unknown>[]; memoryMoved: boolean } | null,
    /** When set, the critique's lenses as the lenses op answers them; null, the op answers none. */
    lenses: null as Record<string, unknown>[] | null,
    /** When set, the person's ledger as the corrections op answers it (its cards, each practice's count); null, the op answers none. */
    corrections: null as Record<string, unknown> | null,
    /** Files the plugin ships, by the end of their path (`/flows/starter/bugfix.geml`): read where the project has none at that path. */
    shipped: new Map<string, string>(),
    /** When set, the project dictionary's keys allowed everywhere, as the outward op keeps and answers them; null, the op answers none. */
    outward: null as string[] | null,
    store: new Map<string, unknown>(),
    notified: [] as string[],
    copied: [] as string[],
    toasts: [] as string[],
    /** The work item's artifacts the board answer carries; null carries none. */
    artifacts: null as unknown,
    /** The opener commands run, by argument vector. */
    launched: [] as string[][],
    /** How many times the registry was asked (the default browser, on Windows). */
    regAsked: 0,
    /** Whether an open of the held bridge (askHeld in register.tsx) is answered; refused unless a test holds one. */
    held: false,
    /** The held bridge's opens asked (refused ones too), by argument vector, and its closes. */
    heldOpens: [] as string[][],
    heldClosed: 0,
    /** The ops sent to the held bridge, and those that started a process of their own. */
    heldSent: [] as string[],
    spawned: [] as string[],
    /** When set, the held child ends instead of answering the next request. */
    heldExit: false,
    /** While set, the held child's output is not read: the request with it stays in flight. */
    heldHold: null as Promise<void> | null,
    /** What the held child has written and not been read: answer lines, or its exit. */
    pieces: [] as (string | 'exit')[],
    /** The probes for Node run: `--version` of each candidate, the shells asked where it is. */
    probes: [] as string[],
    /** The machine the bridge reports (process.platform). */
    platform: 'linux',
    /** The messages typed mid-turn the transcript holds, as turn-ids answers them. */
    queued: [] as { uuid: string; text: string; at: string }[],
    /** The project's memory the bridge answers. */
    memory: { dir: '/h/memory', entries: [{ file: 'a.md', title: '甲', hook: '第一条', type: 'feedback', at: '2026-10-22T08:00:00Z' }, { file: 'b.md', title: '乙', hook: '第二条', type: 'project', at: '2026-10-21T08:00:00Z' }] },
  }
  const stage = () => `[gemworks] stage #${w.state} · rev ${w.rev}`
  const shell = () => ({
    status: {
      workflow: { name: 'dev', path: '.geml/workflows/dev/flow.geml', title: '开发流程' },
      item: { kind: 'item', id: w.item },
      state: { id: w.state, title: w.state, rev: w.rev, uses: USES[w.state] ?? [], final: w.state === 'done', since: '2026-10-12T09:00:00Z' },
      vars: w.vars,
      sources: { 'tests-pass': 'tool:test', 'pr-open': 'git:pr-open' },
      next: w.approval && w.state === 'review' ? [APPROVAL(w.vars)] : (NEXT(w.vars)[w.state] ?? []),
      refusals: 0, paused: w.paused, gh: { available: true },
    },
    policy: {
      active: true, unit: { kind: 'branch' }, state: w.state, uses: USES[w.state] ?? [],
      fences: { edit: ['build'], test: ['build'], deploy: ['release'] }, rules: ['edit', 'test', 'deploy'], rows: ROWS, files: [], git: true,
      relevant: w.state === 'build' ? ['tests-pass', 'pr-open'] : [], evidence: ['test'],
    },
    contextKey: `${w.item}@${w.rev}`,
    ...(w.synced !== null ? { versions: { gemworks: w.synced, parser: '1.12.5' } } : {}),
  })
  /** What the CLI hands over when an after or verb answer is on another work item than the one the main loop last read. */
  const handoff = (req: Req) => {
    const delivered = typeof req.delivered === 'string' ? req.delivered : undefined
    if (delivered === undefined || delivered.slice(0, delivered.lastIndexOf('@')) === w.item) return {}
    const line = w.journals.has(w.item)
      ? `[gemworks] back on ${w.item} · #${w.state} · rev ${w.rev} · tests-pass ✗ · pr-open ✓`
      : `[gemworks] now on ${w.item} · #${w.state} (new work item)`
    w.journals.add(w.item)
    return { handoff: line, context: stage() }
  }
  const board = () => ({
    states: [
      { id: 'build', title: 'build', description: '写代码和测试', initial: true, final: false, uses: ['edit', 'test'] },
      { id: 'review', title: 'review', description: '', initial: false, final: false, uses: [] },
      { id: 'done', title: 'done', description: '', initial: false, final: true, uses: [] },
    ],
    transitions: [
      { name: 'build→review', from: 'build', to: 'review', judge: 'machine', approval: false, guard: 'tests-pass and pr-open', note: '' },
      { name: 'review→done', from: 'review', to: 'done', judge: 'model', approval: false, note: '' },
    ],
    fences: [{ use: 'edit', states: ['build'] }, { use: 'test', states: ['build'] }],
    ...(w.artifacts !== null ? { artifacts: w.artifacts } : {}),
    tools: ROWS, backlog: null, items: [{ id: 'feat/x', state: w.state, rev: w.rev, at: '2026-10-12T09:00:00Z', paused: w.paused }, ...w.items], timeline: w.timeline, clocks: [], tree: 'tree:1',
    // The flow picture as the CLI sends it: the parser's topology, the overlay, and the SVG a web surface inlines.
    picture: {
      flow: {
        ranks: [['build'], ['review'], ['done']],
        edges: [
          { name: 'build→review', from: 'build', to: 'review', kind: 'forward', label: 'pr-open, tests-pass', sentence: false, marks: [] },
          { name: 'review→done', from: 'review', to: 'done', kind: 'forward', label: '', sentence: true, marks: [] },
        ],
      },
      overlay: { current: w.state },
      svg: '<svg/>',
    },
  })
  const answer = (req: Req) => {
    w.sent.push(req)
    // The outward actions let through, workflow or none: the project dictionary's keys, after the request's changes.
    if (req.op === 'outward' && w.outward !== null) {
      const forget = (req.forget as string[] | undefined) ?? []
      const kept = w.outward.filter((k) => !forget.includes(k))
      w.outward = [...kept, ...((req.allow as string[] | undefined) ?? []).filter((k) => !kept.includes(k))]
      return { v: 1, ok: true, shell: { status: null, policy: null, contextKey: null }, outward: w.outward }
    }
    // A brief goes where the request names the record's .geml/: the bridge writes it, the module never does.
    if (req.op === 'brief') {
      const path = `${String(req.geml)}/briefs/${String(req.id)}.geml`
      w.files.set(path, String(req.text))
      return { v: 1, ok: true, shell: { status: null, policy: null, contextKey: null }, brief: path }
    }
    if (req.op === 'lenses' && w.lenses !== null) return { v: 1, ok: true, shell: { status: null, policy: null, contextKey: null }, lenses: w.lenses }
    if (req.op === 'corrections' && w.corrections !== null) return { v: 1, ok: true, shell: { status: null, policy: null, contextKey: null }, corrections: w.corrections }
    if (!w.workflow) {
      const none = { status: null, policy: null, contextKey: null, problem: { text: 'no workflow here: run `gemworks init`', quiet: true } }
      if (req.op === 'made') return { v: 1, ok: true, shell: none, made: w.made }
      // The project's record and its practices come with the status answer whatever the workflow, as the CLI's do.
      if (req.op === 'status' && (w.practices !== null || w.sessionsDir !== null)) return { v: 1, ok: true, shell: none, ...(w.practices !== null ? { practices: w.practices } : {}), ...(w.sessionsDir !== null ? { sessions: w.sessionsDir } : {}) }
      // And the machine with the attention answer, without the repository's facts.
      if (req.op === 'attention') return { v: 1, ok: true, shell: none, host: { name: 'build-box', platform: w.platform, user: 'dev', branch: 'feat/x' } }
      // And the host's transcripts read into the record.
      if (req.op === 'backfill-list') return { v: 1, ok: true, shell: none, backfill: { sessions: w.transcripts } }
      if (req.op === 'backfill-one') {
        const b = w.backfills.get(String(req.file))
        return typeof b === 'string' ? { v: 1, ok: false, error: `gemworks: ${b}`, shell: none } : { v: 1, ok: true, shell: none, backfill: b ?? { id: String(req.id), turns: 0, files: 0, links: 0 } }
      }
      return ['verb', 'mark', 'advance', 'bind'].includes(req.op) ? { v: 1, ok: false, error: 'no workflow here', shell: none } : { v: 1, ok: true, shell: none }
    }
    if (req.op === 'after' && w.routed !== null) return { v: 1, ok: true, shell: shell(), entered: [], routed: w.routed }
    const ranTests = (req.input as { command?: string } | undefined)?.command === 'npm test'
    if (req.op === 'after' && ranTests && req.exitCode === 0 && w.state === 'build') {
      w.vars['tests-pass'] = true
      w.state = 'review'
      w.rev = 3
      return { v: 1, ok: true, shell: shell(), entered: ['review'], context: stage() }
    }
    // A tool bound to a use this state does not declare: refused, and the refusal recorded.
    if (req.op === 'before' && (req.tool === 'Edit' || req.tool === 'Write') && !(USES[w.state] ?? []).includes('edit')) {
      return { v: 1, ok: true, shell: shell(), refusal: `${String(req.tool)} is edit, which is used only in #build; the workflow is in #${w.state}`, recorded: true }
    }
    // A fenced command pattern: refused unless the person waived it for this call.
    const line = (req.input as { command?: string } | undefined)?.command ?? ''
    if (req.op === 'before' && /wrangler deploy/.test(line) && !(req.waived as string[] | undefined)?.includes('Bash(wrangler deploy)')) {
      return { v: 1, ok: true, shell: shell(), refusal: `"${line}" is deploy, which is used only in #release; the workflow is in #${w.state}`, recorded: true }
    }
    if (req.op === 'pause') { w.paused = true; return { v: 1, ok: true, shell: shell() } }
    if (req.op === 'resume') { w.paused = false; return { v: 1, ok: true, shell: shell(), entered: [] } }
    if (req.op === 'learn') { w.lessons.push(req.lessons); return { v: 1, ok: true, shell: shell() } }
    if (req.op === 'export') return { v: 1, ok: true, shell: shell(), exported: { path: `.geml/exports/${String(req.name ?? 'x')}.${String(req.format)}`, text: String(req.text ?? 'journal text') } }
    if (req.op === 'import') return { v: 1, ok: true, shell: shell(), workflows: ['coding', 'dev'], installed: ['dev', 'mine'], added: { name: 'mine', activated: false } }
    if (req.op === 'add' && req.workflow === undefined) return { v: 1, ok: true, shell: shell(), workflows: ['coding', 'dev', 'matter'], installed: ['dev'] }
    if (req.op === 'advance') {
      w.state = String(req.to)
      w.rev += 1
      return { v: 1, ok: true, shell: shell(), entered: [w.state] }
    }
    if (req.op === 'verb' && req.name === 'move' && w.state === 'build') {
      w.state = 'review'
      w.rev = 5
      return { v: 1, ok: true, shell: shell(), text: '{"to":"review"}', context: stage() }
    }
    if (req.op === 'verb') return { v: 1, ok: true, shell: shell(), text: `[gemworks] work item feat/x · state #${w.state}` }
    if (req.op === 'board') return w.boardless ? { v: 1, ok: true, shell: shell() } : { v: 1, ok: true, shell: shell(), board: board(), todo: w.todo }
    if (req.op === 'artifact') return { v: 1, ok: true, shell: shell(), text: `Recorded the link under feat/x's artifacts.` }
    if (req.op === 'memory' || req.op === 'memory-set' || req.op === 'memory-delete') {
      if (req.op === 'memory-set') w.memory = { ...w.memory, entries: w.memory.entries.map((e) => (e.file === req.file ? { ...e, hook: req.hook } : e)) }
      if (req.op === 'memory-delete') w.memory = { ...w.memory, entries: w.memory.entries.filter((e) => e.file !== req.file) }
      return { v: 1, ok: true, shell: shell(), memory: w.memory }
    }
    if (req.op === 'backfill-list') return { v: 1, ok: true, shell: shell(), backfill: { sessions: w.transcripts } }
    if (req.op === 'turn-ids') {
      const ids = w.turnIdsQueue.length > 0 ? (w.turnIdsQueue.shift() as string[] | null) : w.turnIds
      return ids === null ? { v: 1, ok: false, error: 'gemworks: no transcript', shell: shell() } : { v: 1, ok: true, shell: shell(), backfill: { uuids: ids, messages: w.queued } }
    }
    if (req.op === 'backfill-one') {
      const b = w.backfills.get(String(req.file))
      return typeof b === 'string' ? { v: 1, ok: false, error: `gemworks: ${b}`, shell: shell() } : { v: 1, ok: true, shell: shell(), backfill: b ?? { id: String(req.id), turns: 0, files: 0, links: 0 } }
    }
    if (req.op === 'refresh') return { v: 1, ok: true, shell: shell(), todo: w.todo }
    if (req.op === 'status' && w.practices !== null) return { v: 1, ok: true, shell: shell(), practices: w.practices, ...(w.sessionsDir !== null ? { sessions: w.sessionsDir } : {}) }
    if (req.op === 'status' && w.sessionsDir !== null) return { v: 1, ok: true, shell: shell(), sessions: w.sessionsDir }
    if (req.op === 'attention') return { v: 1, ok: true, shell: shell(), attention: { ahead: w.ahead, prs: w.prs, ...(w.unread.length > 0 ? { unread: w.unread } : {}), ...(w.bump !== null ? { bump: w.bump } : {}) }, ...(w.sessionsDir !== null ? { sessions: w.sessionsDir } : {}), host: { name: 'build-box', platform: w.platform, user: 'dev', branch: 'feat/x' } }
    return { v: 1, ok: true, shell: shell(), ...(req.op === 'before' ? { recorded: false } : {}), ...(req.op === 'after' ? handoff(req) : {}) }
  }
  const ran = (stdout: string, exitCode = 0) => ({ exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false })
  on('process.run', async ($, e) => {
    if (e.argv[2] === 'hook' && w.hold !== null && (JSON.parse(e.init?.stdin ?? '{}') as Req).op === 'after') await w.hold
    if (e.argv[2] === 'hook' && w.holdBoard !== null && (JSON.parse(e.init?.stdin ?? '{}') as Req).op === 'board') await w.holdBoard
    if (e.argv[1] === '--version') { w.probes.push(`${e.argv[0]} --version`); return w.node && e.argv[0] !== '/gone/node' ? { value: ran('v24.1.0\n') } : { deny: 'spawn node ENOENT' } }
    if (e.argv[0] === '/bin/sh') { w.probes.push('sh'); return { value: ran('', 1) } }
    if (e.argv[0] === 'cmd.exe' && e.argv[3] === 'where node') { w.probes.push('where'); return { value: ran('', 1) } }
    if (e.argv[2] === 'hook' && e.argv[0] === '/gone/node') return { deny: 'spawn /gone/node ENOENT' }
    if (e.argv[2] === 'hook') w.spawned.push(String((JSON.parse(e.init?.stdin ?? '{}') as Req).op))
    // git's answer for the checkout a directory is in: the deepest `.git` entry at or above it.
    if (e.argv[0] === 'git' && e.argv[3] === 'rev-parse') {
      const dir = e.argv[2] ?? ''
      const top = [...w.gitEntries].map((g) => g.slice(0, -'/.git'.length)).filter((t) => dir === t || dir.startsWith(`${t}/`)).sort((a, b) => b.length - a.length)[0]
      return { value: top !== undefined ? ran(`${top}
`) : ran('', 128) }
    }
    if (e.argv[2] === 'hook') {
      if (!w.bridge) return { deny: w.bridgeDeny ?? 'timed out after 15000 ms' }
      if (w.raw !== null) return { value: { ...ran(w.raw.stdout, w.raw.exitCode), stderr: w.raw.stderr } }
      if (w.error !== null) return { value: ran(`${JSON.stringify({ v: 1, ok: false, error: `gemworks: ${w.error}` })}\n`) }
      return { value: ran(`${JSON.stringify(answer(JSON.parse(e.init?.stdin ?? '{}') as Req))}\n`) }
    }
    if (['explorer.exe', 'open', 'xdg-open', 'screencapture'].includes(e.argv[0] ?? '')) { w.launched.push([...e.argv]); return { value: ran('') } }
    // Windows: cmd's start and Start-Process, by what their variable names; the registry's default browser, asked once.
    if ((e.argv[0] === 'cmd.exe' && e.argv[3] === 'start') || (e.argv[0] === 'powershell.exe' && (e.argv.at(-1) ?? '').startsWith('Start-Process'))) { w.launched.push([e.argv[0], ...Object.values((e.init as { env?: Record<string, string> } | undefined)?.env ?? {})]); return { value: ran('') } }
    if (e.argv[0] === 'reg') {
      w.regAsked += 1
      return { value: (e.argv[2] ?? '').endsWith('UserChoice') ? ran('\r\n    ProgId    REG_SZ    ChromeHTML\r\n') : ran('\r\n    (Default)    REG_SZ    "C:\\Chrome\\chrome.exe" --single-argument %1\r\n') }
    }
    return { deny: `unexpected ${e.argv.join(' ')}` }
  })
  // The held bridge (askHeld in hooks/register.tsx): an open answered only when the test holds one, nothing started; a send
  // answered at once, its answer line (with the request's seq) the next read, or the child's exit when it ends.
  // Named one by one (the test host's world hears no glob): this file needs an engine with held children, 2.1.341
  // has them; the module itself runs on one without, each request starting its own process there.
  on('process.open', ($, e) => {
    w.heldOpens.push([...e.argv])
    return w.held ? { value: { pid: 4242 } } : { deny: 'no held child in this test' }
  })
  on('process.send', ($, e) => {
    const { seq, ...req } = JSON.parse(e.text) as Req & { seq: number }
    w.heldSent.push(String(req.op))
    w.pieces.push(w.heldExit ? 'exit' : `${JSON.stringify({ ...answer(req as Req), seq })}\n`)
    return { value: undefined }
  })
  on('process.read', async () => {
    if (w.heldHold !== null) await w.heldHold
    const piece = w.pieces.shift()
    return piece === undefined || piece === 'exit' ? { value: { exit: { code: 1, signal: null } } } : { value: { stream: 'stdout' as const, text: piece } }
  })
  on('process.close', () => { w.heldClosed += 1; return { value: undefined } })
  // .geml/context.geml as the CLI writes it: the stage's text in `text {#current}`, the item, state and rev in `data {#stage}`.
  on('fs.write', ($, e) => { w.writes.push(posix(e.path)); w.files.set(posix(e.path), e.text); return { value: undefined } })
  on('fs.exists', ($, e) => ({ value: w.files.has(posix(e.path)) }))
  on('fs.list', ($, e) => {
    const dir = posix(e.path ?? '').replace(/\/$/, '')
    return { value: [...w.files.entries()].filter(([p]) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/')).map(([p, text]) => ({ name: p.slice(dir.length + 1), kind: 'file' as const, size: text.length, mtimeMs: w.mtimes.get(p) ?? 0, isLink: false })) }
  })
  on('fs.read', ($, e) => (posix(e.path).endsWith('/.claude-plugin/plugin.json') && w.manifest !== null ? { value: JSON.stringify({ version: w.manifest }) } : w.files.has(posix(e.path)) ? { value: w.files.get(posix(e.path)) as string }
    : !posix(e.path).startsWith(`${ROOT}/`) && [...w.shipped.keys()].some((end) => posix(e.path).endsWith(end)) ? { value: [...w.shipped].find(([end]) => posix(e.path).endsWith(end))?.[1] as string }
    : posix(e.path) === `${ROOT}/.geml/context.geml`
    ? { value: `=== meta\nprofile = "geml-statechart/v1"\n===\n\n=== data {#stage format=json}\n${JSON.stringify({ item: w.item, state: w.state, rev: w.rev })}\n===\n\n=== text {#current}\n${stage()}\n===\n` }
    : { deny: 'ENOENT' }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: w.cwd }))
  on('fs.stat', ($, e) => (w.gitEntries.has(posix(e.path)) ? { value: { kind: 'file' as const, size: 0, mtimeMs: 0, isLink: false } } : { deny: 'ENOENT' }))
  on('tool.register', ($, e) => {
    const refused = w.refuse[e.name]
    if (refused !== undefined) return { deny: refused }
    w.registered.push(e.name)
    return { value: { tool: `mcp__gemworks__${e.name}` } }
  })
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  on('ui.open', () => {
    w.opened += 1
    return { value: { isPlaced: true } }
  })
  on('ui.close', ($, e) => { w.closed.push(e.id); return { value: undefined } })
  on('ui.toast', ($, e) => { w.toasts.push(e.text); return { value: undefined } })
  on('ui.notify', ($, e) => { w.notified.push(e.text); return { value: { isSent: true, channel: 'test' } } })
  on('ui.copy', ($, e) => { w.copied.push(e.text); return { value: { isCopied: true } } })
  on('store.get', ($, e) => ({ value: w.store.get(e.key) }))
  on('store.set', ($, e) => { w.store.set(e.key, e.value); return { value: undefined } })
  on('store.delete', ($, e) => { w.store.delete(e.key); return { value: undefined } })
  on('env.get', ($, e) => ({ value: e.name === 'LANG' ? 'zh_CN.UTF-8' : e.name === 'HOME' ? HOME : undefined }))
  on('session.id', () => ({ value: 'sess-1234567890' }))
  return w
}

async function start($: Engine, on: On): Promise<ReturnType<typeof mock.clock>> {
  const clock = mock.clock(on)
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  await clock.settle()
  return clock
}

type Drawn = { type: string; key?: string; props?: Record<string, unknown>; children?: (Drawn | string)[] }

const keyOf = (el: Drawn): unknown => el.key ?? el.props?.key
/** Whether a drawing holds the Button keyed `key`. */
const holds = (el: Drawn | string, key: string): boolean => typeof el !== 'string' && ((el.type === 'Button' && keyOf(el) === key) || (el.children ?? []).some((c) => holds(c, key)))
/** The nodes a drawing has, and the Buttons among them. */
const nodesOf = (el: Drawn | string): number => typeof el === 'string' ? 0 : 1 + (el.children ?? []).reduce((n, c) => n + nodesOf(c), 0)
const buttonsOf = (el: Drawn | string): number => typeof el === 'string' ? 0 : (el.type === 'Button' ? 1 : 0) + (el.children ?? []).reduce((n, c) => n + buttonsOf(c), 0)
/** The element keyed `key` in a drawing. */
const findKey = (el: Drawn | string, key: string): Drawn | undefined => {
  if (typeof el === 'string') return undefined
  if (keyOf(el) === key) return el
  for (const c of el.children ?? []) { const f = findKey(c, key); if (f !== undefined) return f }
  return undefined
}
/** Whether a drawing holds an Svg whose alt is `alt`. */
const hasSvg = (el: Drawn | string, alt: string): boolean => typeof el !== 'string' && ((el.type === 'Svg' && el.props?.alt === alt) || (el.children ?? []).some((c) => hasSvg(c, alt)))
/** The Box a press laid over others spans: the parent of the nearest absolutely placed Box above the Button keyed `key`. */
const spanOf = (el: Drawn | string, key: string, path: Drawn[] = []): Drawn | undefined => {
  if (typeof el === 'string') return undefined
  if (el.type === 'Button' && keyOf(el) === key) {
    const i = path.map((p) => p.props?.position).lastIndexOf('absolute')
    return i > 0 ? path[i - 1] : undefined
  }
  for (const c of el.children ?? []) { const found = spanOf(c, key, [...path, el]); if (found !== undefined) return found }
  return undefined
}

/** The words a drawing shows, in order: what a Box drawn hidden holds (a card the pointer reveals) left out. */
const shown = (el: Drawn | string, out: string[] = []): string[] => {
  if (typeof el === 'string') { if (el.trim() !== '') out.push(el.trim()); return out }
  if (el.props?.display === 'none') return out
  // A button with only its label, drawn as the label alone or (one size down, budget.ts stepDown) as one Text of it.
  const only = el.children ?? []
  const first = only[0]
  const sized = first !== undefined && typeof first !== 'string' && first.type === 'Text' && JSON.stringify(first.props) === JSON.stringify({ size: 'footnote' })
  const labelOnly = only.length === 0 || (only.length === 1 && sized && typeof first !== 'string' && (first.children ?? []).length === 1 && first.children?.[0] === el.props?.label)
  if (el.type === 'Button' && labelOnly) { out.push(`[${String(el.props?.label)}]`); return out }
  for (const c of el.children ?? []) shown(c, out)
  return out
}

/** The card the pointer reveals over the band's title: the one thing whole. */
const bandCard = async ($: Engine): Promise<string | undefined> => {
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  const hidden = (el: Drawn | string): Drawn | undefined => {
    if (typeof el === 'string') return undefined
    if (el.props?.display === 'none') return el
    for (const c of el.children ?? []) { const found = hidden(c); if (found !== undefined) return found }
    return undefined
  }
  const card = hidden((await band.drawn()) as unknown as Drawn)
  await band.unmount()
  return card === undefined ? undefined : shown({ ...card, props: {} }).join(' ')
}

/** The band as a person reads it: its words, a button as [label], a space between; on the terminal unless told. */
const bandText = async ($: Engine, surface: 'terminal' | 'desktop' = 'terminal', bodyColumns = BAND.bodyColumns): Promise<string> => {
  const band = await $.ui.mount({ plugin: 'gemworks', surface, component: 'AbovePrompt', props: { ...BAND, bodyColumns } })
  const text = shown((await band.drawn()) as unknown as Drawn).join(' ')
  await band.unmount()
  return text
}

test('real event order: session start, a test run moves the stage, the board moves it again, the next prompt hears of it', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  let seen: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    seen = e.context
    return { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }
  })
  await start($, on)
  expect(w.sent.map((r) => r.op), 'the board the inbox is built from is read at the start; the ledger, for the practice reminders').toEqual(['status', 'board', 'attention', 'corrections'])
  expect(w.sent[0]).toMatchObject({ v: 1, root: ROOT })
  expect(w.registered).toEqual(['status', 'move', 'set', 'note', 'artifact', 'ask', 'work', 'brief', 'findings', 'practice', 'propose', 'rule'])

  const tests = await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', tool: 'Bash', callId: 'b1', exitCode: 0, isError: false, gitOperation: false, input: { command: 'npm test' } })
  expect(tests.context).toEqual(['[gemworks] stage #review · rev 3'])

  await $.prompt.submit({ text: 'go on', wait: false, origin: COMPOSER })
  expect(sans(seen)).toBeUndefined()

  const opened = await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  expect(opened.text).toBe('已打开 Gemworks 看板。')
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-flow' })
  await pane.press({ key: 'advance-review→done' })
  expect(w.sent.filter((r) => r.op === 'advance').at(-1)).toMatchObject({ to: 'done' })

  await $.prompt.submit({ text: 'and now?', wait: false, origin: COMPOSER })
  expect(sans(seen)).toEqual(['[gemworks] stage #done · rev 4'])
})

test('the session moved to another checkout: the next prompt reads the workflow there; a directory in no checkout, or deeper in the same one, keeps the root', async ($, on) => {
  const w = world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  w.gitEntries.add(`${ROOT}/.git`)
  await start($, on)
  expect(w.sent[0]).toMatchObject({ root: ROOT })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' })

  w.cwd = `${ROOT}/src/deep`
  w.sent.length = 0
  await $.prompt.submit({ text: 'go on', wait: false, origin: COMPOSER })
  expect(w.sent.filter((r) => r.op === 'status'), 'a directory inside the same checkout starts nothing').toEqual([])

  const other = '/work/app-feature'
  w.gitEntries.add(`${other}/.git`)
  w.cwd = `${other}/lib`
  await $.prompt.submit({ text: 'and here?', wait: false, origin: COMPOSER })
  expect(w.sent.find((r) => r.op === 'status'), 'the bridge starts again at the new checkout').toMatchObject({ root: other })
  expect(Object.values((w.store.get(`usage:${ROOT}`) ?? {}) as Record<string, Record<string, number>>)[0], 'what ran in the old checkout is counted under it').toMatchObject({ 'Bash(ls)': 1 })

  w.cwd = '/tmp/scratch'
  w.sent.length = 0
  await $.prompt.submit({ text: 'and now?', wait: false, origin: COMPOSER })
  expect(w.sent.filter((r) => r.op === 'status')).toEqual([])
  expect(w.sent.every((r) => r.root === other)).toBe(true)
})

test('a failing test run reports its exit code; a command no evidence reads costs no spawn, a branch switch does', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, ($, e) => (e.command === 'npm test'
    ? { isError: true, result: 'Exit code 1', text: 'Exit code 1\n1 failing' }
    : { result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  await start($, on)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', exitCode: 1, isError: true })
  const n = w.sent.length
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'ls -la' })
  expect(w.sent.length).toBe(n)
  // git's facts can name another work item after a switch, though the call carries no gitOperation.
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b3', command: 'git switch main' })
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', tool: 'Bash', callId: 'b3', exitCode: 0, gitOperation: false, input: { command: 'git switch main' } })
})

test('a use fenced to another state refuses through the bridge; a broken bridge or an error answer lets the call through, the band says why, and the policy outlives both', async ($, on) => {
  const w = world(on)
  w.state = 'review'
  on('tool.call', { tool: 'Edit' }, () => ({ result: { filePath: `${ROOT}/a.ts` }, text: 'edited' }))
  const clock = await start($, on)
  const refused = await $.tool.call({ tool: 'Edit', tool_use_id: 'e1', file_path: `${ROOT}/a.ts`, old_string: 'a', new_string: 'b' })
  expect(refused.deny ?? refused.text ?? '').toMatch(/Edit is edit, which is used only in #build; the workflow is in #review/)
  expect(w.sent.at(-1)).toMatchObject({ op: 'before', tool: 'Edit', input: { file_path: `${ROOT}/a.ts` } })
  w.bridge = false
  const passed = await $.tool.call({ tool: 'Edit', tool_use_id: 'e2', file_path: `${ROOT}/a.ts`, old_string: 'a', new_string: 'b' })
  expect(passed.text).toBe('edited')
  let band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Text', text: /暂时没应答/ }), 'one request that did not come back is a busy machine, not news').toBeUndefined()
  await band.unmount()
  expect((await $.tool.call({ tool: 'Edit', tool_use_id: 'e3', file_path: `${ROOT}/a.ts`, old_string: 'a', new_string: 'b' })).text).toBe('edited')
  band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Text', text: /暂时没应答/ }), 'two in a row on a busy machine: still no news').toBeUndefined()
  await band.unmount()
  await clock.advance(120_000)
  expect((await $.tool.call({ tool: 'Edit', tool_use_id: 'e3b', file_path: `${ROOT}/a.ts`, old_string: 'a', new_string: 'b' })).text).toBe('edited')
  band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Text', text: /暂时没应答，不拦操作/ }), 'none back for two minutes: said, and that nothing is held up').toBeDefined()
  await band.unmount()

  // An answer with no shell (the CLI's request threw) says nothing about the workflow: the call goes through, the band
  // shows the error, and the last policy stays, so the next healthy answer refuses again.
  w.bridge = true
  w.error = 'journal.geml.lock is held by another process'
  const errored = await $.tool.call({ tool: 'Edit', tool_use_id: 'e3', file_path: `${ROOT}/a.ts`, old_string: 'a', new_string: 'b' })
  expect(errored.text).toBe('edited')
  const failing = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(await failing.find({ type: 'Text', text: /gemworks：journal.geml.lock is held by another process/ })).toBeDefined()
  await failing.unmount()
  w.error = null
  const again = await $.tool.call({ tool: 'Edit', tool_use_id: 'e4', file_path: `${ROOT}/a.ts`, old_string: 'a', new_string: 'b' })
  expect(again.deny ?? again.text ?? '').toMatch(/used only in #build/)
  expect(await bandText($)).toBe('» 进行中 feat/x · review [看板]')
})

test('the three model tools are served by the bridge', async ($, on) => {
  const w = world(on)
  await start($, on)
  const r = await $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: 'v1' })
  expect(r.result).toBe('[gemworks] work item feat/x · state #build')
  expect(w.sent.at(-1)).toMatchObject({ op: 'verb', name: 'status', callId: 'v1' })
  expect(w.sent.at(-1)?.args).toEqual({})
})

test('one Node held for the session answers its requests; what asks gh or reads every transcript starts a process of its own', async ($, on) => {
  const w = world(on)
  w.held = true
  await start($, on)
  expect(w.heldOpens.map(([node, bundle, ...rest]) => [node, bundle?.endsWith('/dist/gemworks.mjs'), ...rest]), 'started once, as the bundle\'s held mode').toEqual([['node', true, 'hook', '--serve']])
  expect(w.heldSent).toEqual(['status', 'board', 'corrections'])
  expect(w.spawned, 'gh\'s facts: a process of their own, not behind the others').toEqual(['attention'])
  const r = await $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: 'v1' })
  expect(r.result).toBe('[gemworks] work item feat/x · state #build')
  expect(w.heldSent.at(-1)).toBe('verb')
  expect(w.heldOpens, 'the same child').toHaveLength(1)
})

test('a held child that ends loses the request it was asked, which is not asked again; the next request starts another', async ($, on) => {
  const w = world(on)
  w.held = true
  await start($, on)
  w.heldExit = true
  const lost = await $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: 'v1' })
  expect(lost.result).not.toContain('work item feat/x')
  expect(w.spawned, 'it may have acted: not sent to another process').not.toContain('verb')
  expect(w.heldClosed, 'the ended child let go').toBe(1)
  w.heldExit = false
  const r = await $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: 'v2' })
  expect(r.result).toBe('[gemworks] work item feat/x · state #build')
  expect(w.heldOpens, 'another child').toHaveLength(2)
})

test('a request made while another is with the held child starts a process of its own, and does not wait behind it', async ($, on) => {
  const w = world(on)
  w.held = true
  const clock = await start($, on)
  let release = (): void => undefined
  w.heldHold = new Promise((r) => { release = r })
  const first = $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: 'v1' })
  await clock.settle()
  const second = await $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: 'v2' })
  expect(second.result, 'answered while the first is still with the child').toBe('[gemworks] work item feat/x · state #build')
  expect(w.spawned.filter((op) => op === 'verb')).toHaveLength(1)
  w.heldHold = null
  release()
  expect((await first).result).toBe('[gemworks] work item feat/x · state #build')
  expect(w.heldSent.filter((op) => op === 'verb')).toHaveLength(1)
  expect(w.heldOpens, 'one child all along').toHaveLength(1)
})

test('a held child refused (an organization\'s hook, say): each request starts its own process, and after three refusals none is asked for', async ($, on) => {
  const w = world(on)
  await start($, on)
  for (const id of ['v1', 'v2', 'v3']) expect((await $.tool.call({ tool: 'mcp__gemworks__status', tool_use_id: id })).result).toBe('[gemworks] work item feat/x · state #build')
  expect(w.heldSent).toEqual([])
  expect(w.spawned.filter((op) => op === 'verb')).toHaveLength(3)
  expect(w.heldOpens, 'asked three times, then no more').toHaveLength(3)
})

test('the Node a start found is kept for the next session, which runs no probe for it', async ($, on) => {
  const w = world(on)
  await start($, on)
  expect(w.probes, 'the node on the PATH first, so no shell is asked').toEqual(['node --version'])
  expect(w.store.get('node')).toBe('node')
})

test('a session whose kept Node is there asks it at once, with no probe', async ($, on) => {
  const w = world(on)
  w.store.set('node', 'node')
  await start($, on)
  expect(w.probes).toEqual([])
  expect(w.sent.map((r) => r.op).slice(0, 1)).toEqual(['status'])
})

test('a kept Node that is gone is found again, kept, and the start asked again with it', async ($, on) => {
  const w = world(on)
  w.store.set('node', '/gone/node')
  await start($, on)
  expect(w.probes).toEqual(['node --version'])
  expect(w.store.get('node'), 'found again and kept').toBe('node')
  expect(w.sent.filter((r) => r.op === 'status'), 'asked again with the one found').toHaveLength(1)
  expect(await bandText($)).toBe('» 进行中 feat/x · build [看板]')
})

test('the band and /gemworks, on terminal and desktop', async ($, on) => {
  world(on)
  await start($, on)
  // The mark is a character on the terminal, a picture on a desktop; the rest reads the same.
  expect(await bandText($)).toBe('» 进行中 feat/x · build [看板]')
  // On a desktop the screenshot icon stands left of the board's (the bridge reports linux, the session is local).
  expect(await bandText($, 'desktop')).toBe('[　　] 进行中 feat/x · build [　　　] [　　] [　　]')
  const desktop = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await desktop.find({ type: 'Svg' })).toBeDefined()
  await desktop.unmount()
  expect(await bandCard($), 'the pointer on the title shows the one thing whole, and where it runs').toBe('进行中 feat/x · build · 下一步「review」 · 自动 · 运行于 build-box · app · feat/x')
  const out = await $.command.run({ command: 'gemworks', args: '', origin: COMPOSER, presentation: PRESENTATION })
  expect(out.text).toContain('工作项 feat/x · 阶段 #build')
  expect(out.text).toContain('工具：edit test')
})

test('no Node: the band says so, tool calls pass untouched, and nothing is sent', async ($, on) => {
  const w = world(on)
  w.node = false
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: 'ran' }))
  await start($, on)
  expect((await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })).text).toBe('ran')
  expect(w.sent).toEqual([])
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Text', text: /找不到 node/ })).toBeDefined()
})

test('an engine that lacks a call the module needs: the band names it with the version of the engine, and tool calls pass untouched', async ($, on) => {
  const w = world(on)
  on('session.version', () => ({ value: { version: '2.1.340', base: '2.1.340', builtAt: '2026-11-20T00:00:00Z' } }))
  // The bridge's spawn fails the way a call the engine no longer has does.
  w.bridge = false
  w.bridgeDeny = 'TypeError: $.process.run is not a function'
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: 'ran' }))
  await start($, on)
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const said = (await band.findAll({ type: 'Text' })).map((x) => x.text).join(' | ')
  expect(await band.find({ type: 'Text', text: /Claude Code 2.1.340 改了插件接口，gemworks 暂停：缺 process.run/ }), said).toBeDefined()
  const sent = w.sent.length
  expect((await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })).text).toBe('ran')
  expect(w.sent.length, 'nothing more is asked of the bridge').toBe(sent)
})

test('on the desktop, no icon of the board keeps its picture in the flow beside its press', async ($, on) => {
  // A picture in the flow of a box that also holds a press made the desktop app (19.9903) walk the pane back up a row at
  // each drawing once the pane held the keys, until the press was in view again: every tab, the moment it was scrolled
  // (2026-12-14, found with a test pane that drew the board's own tree). The picture floats under the press instead.
  world(on)
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const isPress = (c: Drawn | string): boolean => typeof c !== 'string' && c.props?.position === 'absolute' && buttonsOf(c) > 0
  // Each box that lays a press over itself, by its key, where a picture is one of its own children in the flow.
  const inFlow = (el: Drawn | string): string[] => typeof el === 'string' ? []
    : [...((el.children ?? []).some(isPress) && (el.children ?? []).some((c) => typeof c !== 'string' && c.type === 'Svg') ? [String(keyOf(el))] : []),
      ...(el.children ?? []).flatMap(inFlow)]
  const tree = (await pane.drawn()) as unknown as Drawn
  expect(findKey(tree, 'tab-items-icon'), 'the tab is an icon with its press laid over it').toBeDefined()
  expect(hasSvg(findKey(tree, 'tab-items-icon') as Drawn, 'items'), 'its picture is still drawn').toBe(true)
  expect(inFlow(tree), 'no picture in the flow of a box its press lies over').toEqual([])
  await pane.press({ key: 'tab-sessions' })
  expect(inFlow((await pane.drawn()) as unknown as Drawn), 'on another tab as well').toEqual([])
  await pane.unmount()
})

test('the board draws its header and its four tabs on every surface, opening on the work items', async ($, on) => {
  world(on)
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const pane = await $.ui.mount({ plugin: 'gemworks', surface, component: 'Pane', requestId: 'gemworks-board', props: PANE })
    for (const key of ['tab-sessions', 'tab-flow', 'tab-items', 'tab-tools', 'dialog-share', 'dialog-settings', 'dialog-upgrade', 'dialog-about']) {
      expect(await pane.find({ type: 'Button', key })).toBeDefined()
    }
    expect(await pane.find({ type: 'Button', key: 'tab-journal' }), '记录 is gone').toBeUndefined()
    expect(await pane.find({ type: 'Button', key: 'tab-pending' }), 'what waits is on the work items tab, not a tab of its own').toBeUndefined()
    if (surface === 'desktop') {
      // The work item's row between the header's rule and the tabs': a rule on each side of it.
      const rules = (el: Drawn | string): string[] => typeof el === 'string' ? [] : [...(/^rule-/.test(String(keyOf(el) ?? '')) ? [String(keyOf(el))] : []), ...(el.children ?? []).flatMap(rules)]
      expect(rules((await pane.drawn()) as unknown as Drawn).slice(0, 3)).toEqual(['rule-top', 'rule-head', 'rule-tabs'])
    }
    const texts = async (): Promise<string> => (await pane.findAll({ type: 'Text' })).map((x) => x.text).join(' | ')
    // The mark and the name: characters on the terminal; where the surface draws pictures, the wide lockup says both.
    if (surface === 'terminal') {
      expect(await pane.find({ type: 'Text', text: '»' }), await texts()).toBeDefined()
      expect(await pane.find({ type: 'Text', text: 'Gemworks' })).toBeDefined()
    } else {
      const lockup = (await pane.findAll({ type: 'Svg' })).find((x) => x.props['alt'] === 'Gemworks')
      expect(lockup, 'the header draws the lockup').toBeDefined()
      expect(Number(lockup!.props['width']) > Number(lockup!.props['height']), 'the wide lockup, not the square mark').toBe(true)
      expect(await pane.find({ type: 'Text', text: 'Gemworks' }), 'the lockup says the name; no text repeats it').toBeUndefined()
    }
    // Under it: the work item, its stage, its flow.
    for (const said of ['feat/x', 'build', '开发流程']) expect(await pane.find({ type: 'Text', text: said }), await texts()).toBeDefined()
    expect(await pane.find({ type: 'Text', text: '暂无' }), `the work items first, nothing waiting: ${await texts()}`).toBeDefined()
    expect(await pane.find({ type: 'Text', text: '当前 · build' }), await texts()).toBeDefined()
    await pane.press({ key: 'tab-flow' })
    // #build's transition waits on its guard: drawn, not offered, since a person's advance would be refused.
    expect(await pane.find({ type: 'Button', key: 'advance-build→review' })).toBeUndefined()
    // The picture is the parser's drawing where a surface draws pictures, boxes and lines on the terminal.
    if (surface === 'terminal') expect(await pane.find({ type: 'Text', text: /→ #review {2}自动 {2}要求 tests-pass and pr-open（未满足）/ }), await texts()).toBeDefined()
    expect(await pane.find({ type: 'Text', text: '此步可用' }), await texts()).toBeDefined()
    expect(await pane.find({ type: 'Text', text: 'Edit · Write' }), await texts()).toBeDefined()
    await pane.press({ key: 'tab-tools' })
    expect(await pane.find({ type: 'Button', key: 'open-tool-Bash(npm test)' }), await texts()).toBeDefined()
    expect(await pane.find({ type: 'Text', text: 'npm test' }) ?? await pane.find({ type: 'Button', text: 'npm test' }), 'the name, as words where pictures are drawn').toBeDefined()
    expect(await pane.find({ type: 'Text', text: '跑测试（首选）' }), await texts()).toBeDefined()
    await pane.press({ key: 'tab-sessions' })
    expect(await pane.find({ type: 'Text', text: /还没有 prompt/ })).toBeDefined()
    await pane.press({ key: 'tab-items' })
    await pane.unmount()
  }
})

test("a subagent's tool call that moves the stage: the subagent reads it, and the main thread's next prompt still does", async ($, on) => {
  world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  let seen: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    seen = e.context
    return { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }
  })
  await start($, on)
  const sub = await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test', agentId: 'agent-7' })
  expect(sub.context).toEqual(['[gemworks] stage #review · rev 3'])
  await $.prompt.submit({ text: 'go on', wait: false, origin: COMPOSER })
  expect(sans(seen)).toEqual(['[gemworks] stage #review · rev 3'])
  await $.prompt.submit({ text: 'and?', wait: false, origin: COMPOSER })
  expect(sans(seen)).toBeUndefined()
})

test("a subagent's move: the result carries the stage, and the main thread's next prompt still does", async ($, on) => {
  world(on)
  let seen: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    seen = e.context
    return { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }
  })
  await start($, on)
  const sub = await $.tool.call({ tool: 'mcp__gemworks__move', tool_use_id: 'v1', to: 'review', agentId: 'agent-2' })
  expect(sub.context).toEqual(['[gemworks] stage #review · rev 5'])
  await $.prompt.submit({ text: 'go on', wait: false, origin: COMPOSER })
  expect(sans(seen)).toEqual(['[gemworks] stage #review · rev 5'])
})

test('a registration the engine refuses: the start goes on, and the band says which', async ($, on) => {
  const w = world(on)
  w.refuse = { set: 'a tool named set is already registered' }
  await start($, on)
  expect(w.sent.map((r) => r.op)).toEqual(['status', 'board', 'attention', 'corrections'])
  expect(w.registered).toEqual(['status', 'move', 'note', 'artifact', 'ask', 'work', 'brief', 'findings', 'practice', 'propose', 'rule'])
  expect(await bandText($, 'terminal', 400)).toMatch(/^» gemworks：没有注册上 set（[^（]*already registered[^）]*） \[看板\]$/)
})

test('a bundle that was never built: the band shows the error line and the build to run', async ($, on) => {
  const w = world(on)
  w.raw = { stdout: '', exitCode: 1, stderr: "node:internal/modules/cjs/loader:1479\n  throw err;\n\nError: Cannot find module '/p/dist/gemworks.mjs'\n" }
  await start($, on)
  // The band names the checkout, and a long one cuts the line short: the whole sentence is the command's, below.
  expect(await bandText($)).toMatch(/^» gemworks：桥接没有构建 — 在 .+ \[重试\]$/)
  const said = await $.command.run({ command: 'gemworks', args: '', origin: COMPOSER, presentation: PRESENTATION })
  expect(said.text).toMatch(/^gemworks：桥接没有构建 — 在 \S+ 运行 npm run build（Error: Cannot find module '\/p\/dist\/gemworks\.mjs'）$/)
})

test('a start that found no Node is tried again by a tool call or a prompt after ten seconds; one that answered is not tried again', async ($, on) => {
  const w = world(on)
  w.node = false
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: 'ran' }))
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })
  expect(w.sent).toEqual([])
  w.node = true
  await clock.advance(5_000)
  await $.prompt.submit({ text: 'go on', wait: false, origin: COMPOSER })
  expect(w.sent, 'not within ten seconds').toEqual([])
  await clock.advance(6_000)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'ls' })
  expect(w.sent.map((r) => r.op)).toEqual(['status'])
  await clock.settle()
  expect(w.sent.map((r) => r.op)).toEqual(['status', 'board'])
  expect(await bandText($)).toBe('» 进行中 feat/x · build [看板]')
  await clock.advance(120_000)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b3', command: 'ls' })
  expect(w.sent.filter((r) => r.op === 'status'), 'a start that answered is not tried again').toHaveLength(1)
})

test('the board in a project with no workflow of its own opens on the light flows; with the bridge down it says why instead of waiting', async ($, on) => {
  const w = world(on)
  w.workflow = false
  await start($, on)
  const none = await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  expect(none.text).toBe('已打开 Gemworks 看板。')
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Text', text: /这个项目还没有流程/ }), 'no workflow of its own is nothing missing').toBeUndefined()
  expect(await pane.find({ type: 'Text', text: /正在读取/ })).toBeUndefined()
  await pane.unmount()

  w.workflow = true
  expect((await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })).text).toBe('已打开 Gemworks 看板。')
  w.bridge = false
  const down = await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  expect(down.text).toMatch(/^看板打不开：暂时没应答，不拦操作（[^）]*timed out after 15000 ms）$/, 'the person asked for the board: told at once')
  const stale = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await stale.press({ key: 'tab-flow' })
  expect(await stale.find({ type: 'Text', text: /^gemworks：暂时没应答/ })).toBeDefined()
  expect(await stale.find({ type: 'Text', text: /▶ build/ }), 'the last board stays under the reason').toBeDefined()
})

test('the 产物 tab in a project with no workflow: read when the tab is chosen and listed at once; a press narrows it to a kind and lists more, and the pane stays one the desktop can draw', async ($, on) => {
  const w = world(on)
  w.workflow = false
  const at = (n: number): string => new Date(Date.UTC(2026, 9, 29, 12) - n * 3_600_000).toISOString()
  w.made = { entries: Array.from({ length: 104 }, (_, n) => n % 10 === 3
    ? { item: 'main', kind: 'link', name: `样稿 ${n}`, open: `https://claude.ai/artifact/L${n}`, versions: 1, version: '1', at: at(n) }
    : { item: 'main', kind: 'file', name: `.geml/design/f${n}.html`, open: `${ROOT}/.geml/design/f${n}.html`, versions: 1, version: '1', at: at(n) }) }
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  await pane.press({ key: 'tab-made' })
  await clock.settle()
  expect(w.sent.some((r) => r.op === 'made'), 'read behind the tab: no workflow has no board read to bring it').toBe(true)
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: 'f0.html' }), 'the newest, at once: nothing to unfold').toBeDefined()
  expect(await pane.find({ type: 'Text', text: /^工作项之前 · \d\d:\d\d$/ }), 'what no work item made says so').toBeDefined()
  const parentOf = (el: Drawn | string, key: string): Drawn | undefined => typeof el === 'string' ? undefined
    : (el.children ?? []).some((c) => typeof c !== 'string' && c.type === 'Button' && keyOf(c) === key) ? el
    : (el.children ?? []).reduce<Drawn | undefined>((f, c) => f ?? parentOf(c, key), undefined)
  const filters = parentOf((await pane.drawn()) as unknown as Drawn, 'made-kind-all')
  expect(filters?.props?.gap, 'a cell between the filters, so five fit a narrow pane on one line').toBe(1)
  for (let n = 0; n < 5; n++) { await pane.press({ key: 'made-more' }); await pane.unmount(); pane = await mount() }
  const count = (el: Drawn | string): number => (typeof el === 'string' ? 1 : 1 + (el.children ?? []).reduce((n, c) => n + count(c), 0))
  expect(count((await pane.drawn()) as unknown as Drawn), 'sixty at most, whatever was pressed').toBeLessThan(1_100)
  expect(await pane.find({ type: 'Button', key: 'made-newest' }), 'the newest folded away, a press back').toBeDefined()
  await pane.press({ key: 'made-kind-link' })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: 'f0.html' }), 'narrowed to links: no file').toBeUndefined()
  expect(await pane.find({ type: 'Text', text: '样稿 3' }), 'the links').toBeDefined()
  await pane.unmount()
})

test('a shell the band or the board cannot draw: one line says so', async ($, on) => {
  const w = world(on)
  await start($, on)
  w.raw = { stdout: `${JSON.stringify({ v: 1, ok: true, shell: { status: { item: { kind: 'item', id: 'x' } }, policy: null, contextKey: null } })}\n`, exitCode: 0, stderr: '' }
  await $.command.run({ command: 'gemworks', args: '', origin: COMPOSER, presentation: PRESENTATION })
  expect(await bandText($)).toMatch(/^» gemworks：状态带画不出来（/)
  w.raw = { stdout: `${JSON.stringify({ v: 1, ok: true, shell: { status: null, policy: null, contextKey: null }, board: { states: null } })}\n`, exitCode: 0, stderr: '' }
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-flow' })
  expect(await pane.find({ type: 'Text', text: /^gemworks：流程画不出来（/ }), 'the tab says it cannot be drawn, by its name').toBeDefined()
})

test('the board is read again after an answer that moved the stage, and after /gemworks use', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const boards = () => w.sent.filter((r) => r.op === 'board').length
  expect(boards(), 'once at the start, once for the command').toBe(2)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' })
  await clock.settle()
  expect(boards(), 'nothing moved').toBe(2)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'npm test' })
  await clock.settle()
  expect(boards()).toBe(3)
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-flow' })
  expect(await pane.find({ type: 'Button', key: 'advance-review→done' })).toBeDefined()
  await pane.unmount()
  await $.command.run({ command: 'gemworks', args: 'use dev', origin: COMPOSER, presentation: PRESENTATION })
  await clock.settle()
  expect(boards()).toBe(4)
})

test('the to-do count a refresh read stays on the band while the stage is the one it was read in, until a later refresh or board answer replaces it', async ($, on) => {
  const w = world(on)
  w.todo = { item: 'feat/x', state: 'build', count: 7 }
  let failing = true
  on('tool.call', { tool: 'Bash' }, () => (failing
    ? { isError: true, result: 'Exit code 1', text: 'Exit code 1\n1 failing' }
    : { result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  await start($, on)
  const drawn = async (text: string | RegExp) => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
    const found = await band.find({ type: 'Text', text })
    await band.unmount()
    return found
  }
  expect(await drawn('待办 7 项')).toBeDefined()
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', callId: 'b1', exitCode: 1 })
  expect(await drawn('待办 7 项')).toBeDefined()
  w.todo = { item: 'feat/x', state: 'build', count: 1000 }
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  expect(await drawn('待办 999+ 项')).toBeDefined()
  failing = false
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'npm test' })
  expect(w.state, 'a green run moved the stage on').toBe('review')
  expect(await drawn(/待办/), 'the count was read in #build').toBeUndefined()
  w.todo = null
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  expect(await drawn(/待办/)).toBeUndefined()
})

test('a call that may act in another checkout goes to the bridge with the directory it starts in; one in the session\'s checkout is decided from the policy', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  on('tool.call', { tool: 'Write' }, () => ({ result: { type: 'create' }, text: 'written' }))
  await start($, on)
  const wt = `${ROOT}/.claude/worktrees/agent-1`
  w.gitEntries.add(`${wt}/.git`)
  const sent = async (call: Record<string, unknown>): Promise<unknown[][]> => {
    const n = w.sent.length
    await $.tool.call(call as never)
    return w.sent.slice(n).map((r) => [r.op, r.cwd])
  }
  // The main loop in the root: a command no evidence reads costs no spawn, and the policy has nothing to refuse.
  expect(await sent({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' })).toEqual([])
  // A cd in the line: where the commands run is the bridge's to follow.
  expect(await sent({ tool: 'Bash', tool_use_id: 'b2', command: 'cd .claude/worktrees/agent-1 && ls' })).toEqual([['before', ROOT], ['after', ROOT]])
  // A file written in the worktree: the worktree's work item judges it, and it never becomes the session's last file.
  expect(await sent({ tool: 'Write', tool_use_id: 'w1', file_path: `${wt}/src/a.ts`, content: 'x' })).toEqual([['before', ROOT], ['after', ROOT]])
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', tool: 'Write', input: { file_path: `${wt}/src/a.ts` }, wrotePath: '.claude/worktrees/agent-1/src/a.ts' })
  // A subagent in its isolated worktree: every call, from there.
  w.cwd = wt
  expect(await sent({ tool: 'Bash', tool_use_id: 'b3', command: 'ls', agentId: 'agent-1' })).toEqual([['before', wt], ['after', wt]])
  // Below the root with no checkout of its own on the way up: the policy decides again.
  w.cwd = `${ROOT}/src`
  expect(await sent({ tool: 'Bash', tool_use_id: 'b4', command: 'ls' })).toEqual([])
  w.cwd = '/elsewhere/app'
  expect(await sent({ tool: 'Bash', tool_use_id: 'b5', command: 'ls' })).toEqual([['before', '/elsewhere/app'], ['after', '/elsewhere/app']])
})

test("another work item's stage text reaches the subagent working there, never the main loop, which keeps the session's", async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  let seen: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    seen = e.context
    return { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }
  })
  await start($, on)
  const wt = `${ROOT}/.claude/worktrees/agent-1`
  w.gitEntries.add(`${wt}/.git`)
  w.cwd = wt
  w.routed = { item: 'worktree-agent-1', context: '[gemworks] stage #build · worktree-agent-1' }
  const sub = await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test', agentId: 'agent-1' })
  expect(sub.context).toEqual(['[gemworks] stage #build · worktree-agent-1'])
  w.cwd = ROOT
  const main = await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'cd .claude/worktrees/agent-1 && npm test' })
  expect(main.context).toBeUndefined()
  await $.prompt.submit({ text: 'go on', wait: false, origin: COMPOSER })
  expect(sans(seen), 'the next prompt carries the session\'s own stage: nothing marked the other item\'s as delivered').toEqual(['[gemworks] stage #build · rev 0'])
})

test('a branch switch hands the new work item over in the result; switching back says where the old one stood; a subagent asks for no handoff', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  let seen: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    seen = e.context
    return { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }
  })
  await start($, on)
  await $.prompt.submit({ text: 'go', wait: false, origin: COMPOSER })
  expect(sans(seen)).toEqual(['[gemworks] stage #build · rev 0'])
  w.item = 'feat/y'
  const there = await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'git switch -c feat/y' })
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', delivered: 'feat/x@0' })
  expect(there.context).toEqual(['[gemworks] now on feat/y · #build (new work item)\n[gemworks] stage #build · rev 0'])
  await $.prompt.submit({ text: 'and?', wait: false, origin: COMPOSER })
  expect(sans(seen), 'handed over with the result: the next prompt does not repeat it').toBeUndefined()
  w.item = 'feat/x'
  const back = await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'git switch feat/x' })
  expect(w.sent.at(-1)).toMatchObject({ op: 'after', delivered: 'feat/y@0' })
  expect(back.context).toEqual(['[gemworks] back on feat/x · #build · rev 0 · tests-pass ✗ · pr-open ✓\n[gemworks] stage #build · rev 0'])
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b3', command: 'git switch feat/y', agentId: 'agent-1' })
  expect(w.sent.at(-1)?.op).toBe('after')
  expect(w.sent.at(-1)?.delivered).toBeUndefined()
})

/** A time `minutes` before the mocked clock's now, as the journal writes it. */
const minutesAgo = (clock: ReturnType<typeof mock.clock>, minutes: number): string => new Date(clock.now() - minutes * 60_000).toISOString()

test('an approval edge that holds: the band offers the approval, the inbox lists it, a press moves the workflow through the bridge, and the desktop is told', async ($, on) => {
  const w = world(on)
  w.approval = true
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  const clock = await start($, on)
  expect(w.notified).toEqual([])
  // The tests pass: build → review on its own; review → done now waits for a person.
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })
  await clock.settle()
  expect(w.state).toBe('review')
  expect(w.notified).toEqual(['需验收：feat/x\nreview'])
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Svg' })).toBeDefined()
  expect(await bandText($, 'desktop')).toBe('[　　] 验收 feat/x [　　　] [通过] [　　] [　　]')
  expect((await band.findAll({ type: 'Button' })).map((b) => b.key)).toEqual(['band-mark-open', 'title', 'approve-done', 'capture', 'board'])
  await band.press({ key: 'approve-done' })
  expect(w.sent.filter((r) => r.op === 'advance').at(-1)).toMatchObject({ to: 'done' })
  expect(w.state).toBe('done')
  await band.unmount()
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Text', text: '暂无' }), 'approved: nothing waits').toBeDefined()
  await pane.unmount()
})

test('a line with options whose words do not fit beside them: the words on a row of their own, the options, the screenshot and the board on a row under them', async ($, on) => {
  const w = world(on)
  w.approval = true
  w.platform = 'win32'
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  const clock = await start($, on)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'npm test' })
  await clock.settle()
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: { ...BAND, bodyColumns: 26 } })
  const drawn = (await band.drawn()) as unknown as Drawn
  const find = (el: Drawn | string, key: string): Drawn | undefined => typeof el === 'string' ? undefined : keyOf(el) === key ? el : (el.children ?? []).map((c) => find(c, key)).find((x) => x !== undefined)
  expect(shown(find(drawn, 'band-q-words') as Drawn), 'the words, whole, on their row').toEqual(['验收 feat/x'])
  const below = find(drawn, 'band-q-actions') as Drawn
  for (const key of ['approve-done', 'capture', 'board']) expect(holds(below, key), key).toBe(true)
  // The mark a column of its own; the words' lines and the options one column beside it, so they share one left edge
  // on every surface, whatever width the mark takes.
  const body = find(drawn, 'band-q-body') as Drawn
  expect((body.children ?? []).map((c) => typeof c === 'string' ? c : keyOf(c)), 'the words, then the options, in one column').toEqual(['band-q-words', 'band-q-actions'])
  expect(body.props, 'a step of space between the words and the taller buttons').toMatchObject({ flexDirection: 'column', rowGap: 'sm' })
  expect(holds(body, 'band-mark-open'), 'the mark beside that column, not in it').toBe(false)
  const order = (below.children ?? []).map((c) => typeof c === 'string' ? c : String(keyOf(c) ?? c.type))
  expect(order[0], 'the options start the row, under the words').toBe('approve-done')
  expect(order.indexOf('approve-done')).toBeLessThan(order.indexOf('band-icons'))
  expect(await band.find({ type: 'Button', key: 'title' }), 'no title squeezed beside the options').toBeUndefined()
  await band.unmount()
})

test('a model stuck on one fenced key: the inbox says so, "allow once" lets the next such call through with the fence told, then the fence holds again', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  const clock = await start($, on)
  const reason = '"npx wrangler deploy" is deploy, which is used only in #release; the workflow is in #build; switching the work item is always allowed: x'
  w.timeline = [
    { kind: 'snapshot', rev: 0, at: minutesAgo(clock, 20), state: 'build', cause: 'enter' },
    { kind: 'refused', n: 1, rev: 0, at: minutesAgo(clock, 3), tool: 'Bash', reason, key: 'Bash(wrangler deploy)' },
    { kind: 'refused', n: 2, rev: 0, at: minutesAgo(clock, 2), tool: 'Bash', reason, key: 'Bash(wrangler deploy)' },
    { kind: 'refused', n: 3, rev: 0, at: minutesAgo(clock, 1), tool: 'Bash', reason, key: 'Bash(wrangler deploy)' },
  ]
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const refused = await $.tool.call({ tool: 'Bash', tool_use_id: 'd1', command: 'npx wrangler deploy' })
  expect(refused.deny ?? refused.text ?? '').toMatch(/is deploy, which is used only in #release/)
  expect(w.sent.at(-1)).toMatchObject({ op: 'before', tool: 'Bash' })
  expect((w.sent.at(-1) as Req)['waived']).toBeUndefined()
  await clock.settle()
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Text', text: '已拦截' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: 'Bash(wrangler deploy)' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: '3 分钟内 3 次' })).toBeDefined()
  expect(await pane.find({ type: 'Button', key: 'journal-Bash(wrangler deploy)' }), 'and where the refusals are recorded').toBeDefined()
  expect(await bandText($), 'the band leads with it').toBe('» 已拦截 Bash(wrangler deploy) [放行一次] [看会话] [看板]')
  await pane.press({ key: 'pass-Bash(wrangler deploy)' })
  await pane.unmount()
  const passed = await $.tool.call({ tool: 'Bash', tool_use_id: 'd2', command: 'npx wrangler deploy' })
  expect(passed.text).toBe('ok')
  expect(w.sent.filter((r) => r.op === 'before').at(-1)).toMatchObject({ callId: 'd2', waived: ['Bash(wrangler deploy)'] })
  const again = await $.tool.call({ tool: 'Bash', tool_use_id: 'd3', command: 'npx wrangler deploy' })
  expect(again.deny ?? again.text ?? '', 'the waiver was spent').toMatch(/used only in #release/)
})

test('a tool no row takes goes through: nobody is asked, nothing waits, nothing is learned', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'WebFetch' }, () => ({ result: { bytes: 1 }, text: 'fetched' }))
  let asked = 0
  on('tool.call', { tool: 'AskUserQuestion' }, () => { asked++; return { result: {}, text: '' } })
  await start($, on)
  const fetched = await $.tool.call({ tool: 'WebFetch', tool_use_id: 'f1', url: 'https://x' })
  expect(fetched.text).toBe('fetched')
  expect(asked).toBe(0)
  expect(w.sent.filter((r) => r.op === 'learn')).toEqual([])
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect((await band.findAll({ type: 'Button' })).map((b) => b.key)).not.toContain('pending')
  await band.unmount()
})

test('the practices beside a prompt say why each was learned and how often the same thing was corrected, from the ledger read behind the start', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  w.practices = { list: [
    { id: 'p1', flow: 'bugfix', step: 'confirm', text: '按他报的现象原样去验', why: '10-21 被批找借口糊弄', at: '2026-10-21T00:00:00.000Z', by: 'model', layer: 'project' },
    { id: 'p2', flow: 'bugfix', step: 'confirm', text: '交给他确认的还差要能当场做到', why: '10-29 那一步没有这个按钮', at: '2026-10-20T00:00:00.000Z', by: 'model', layer: 'project' },
  ], memoryMoved: true }
  w.corrections = { cards: [], counts: { p1: { before: 4, after: 0 }, p2: { before: 1, after: 2 } }, flowless: [], unthemed: 0, stale: false, unchecked: 0 }
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => { contexts.push(e.context); return { text: e.text } })
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: '导出跳过不留', flow: 'bugfix', met: ['复现', '修'], needs: '你按一次跳过' }] })
  await $.turn.complete({ answer: '改好了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  // The flow tab never opened: the ledger was read behind the start, so its counts are there for this prompt.
  await $.prompt.submit({ text: '再看下', wait: false, origin: COMPOSER })
  expect((contexts.at(-1) ?? []).find((x) => x.includes('the practices:'))).toBe('[gemworks] at bugfix confirm 你确认 for «导出跳过不留», the practices: (1) 按他报的现象原样去验 — 10-21 被批找借口糊弄; corrected 4 before, 0 since (2) 交给他确认的还差要能当场做到 — 10-29 那一步没有这个按钮; corrected 1 before, 2 since: not holding')
})

test('the practice tool shows the closest practices kept before it writes one; told which it rewrites, it writes it in that one\'s place', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.practices = { list: [{ id: 'p1', flow: '*', step: '*', text: '小改动直接提交 main 不起分支', why: '07-15 他说不用起分支', at: '2026-07-15T00:00:00.000Z', by: 'model', layer: 'project' }], memoryMoved: true }
  w.corrections = { cards: [], counts: { p1: { before: 0, after: 3 } }, flowless: [], unthemed: 0, stale: false, unchecked: 0 }
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '又开分支了', wait: false, origin: COMPOSER })
  const given = { flow: '*', step: '*', text: '小改动直接进 main', why: '11-26 又开了分支', layer: 'project' }
  const held = await $.tool.call({ tool: 'mcp__gemworks__practice', tool_use_id: 'r1', practices: [given] })
  expect(String(held.text ?? held.result)).toMatch(/^Not recorded yet: «小改动直接进 main»[\s\S]*\n\[p1\] \* \*: 小改动直接提交 main 不起分支 — 07-15 他说不用起分支; corrected 0 before, 3 since: not holding\n/)
  expect(w.sent.some((r) => r.op === 'practice-add'), 'nothing written yet').toBe(false)
  const done = await $.tool.call({ tool: 'mcp__gemworks__practice', tool_use_id: 'r2', practices: [{ ...given, replaces: 'p1' }] })
  expect(String(done.text ?? done.result)).toMatch(/takes the place of \[p1\] \(not holding: corrected 3 since\)\.$/)
  expect((w.sent.find((r) => r.op === 'practice-add')?.practices as { replaces?: string }[] | undefined)?.[0]?.replaces).toBe('p1')
})

test('新学到 n 条 on the band is a press: the flow tab opens with the flows of the practices learned today unfolded', async ($, on) => {
  const w = world(on)
  // A project on the light flows, as one with no workflow of its own: the flow tab is their manual, practices under their steps.
  w.workflow = false
  w.sessionsDir = LOGS
  const filled: string[] = []
  on('prompt.fill', ($, e) => { filled.push(e.text); return { isFilled: true, box: { text: e.text, cursor: e.text.length } } })
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  w.practices = { list: [
    { id: 'p1', flow: 'bugfix', step: 'fix', text: '修之前先读引擎契约', why: '', at: new Date().toISOString(), by: 'model', layer: 'personal' },
    { id: 'p2', flow: 'bugfix', step: 'fix', text: '一版只试一个猜测，几个猜测混在一起就不知道是哪个修好的', why: '10-22 页签连死四次', at: '2026-10-01T00:00:00.000Z', by: 'person', layer: 'project' },
    { id: 'p3', flow: '*', step: '*', text: '长时间跑的命令给每条命令设超时', why: '11-01 卡了十多分钟', at: new Date().toISOString(), by: 'model', layer: 'personal' },
  ], memoryMoved: true }
  const clock = await start($, on)
  // The light flows are read behind the start.
  await clock.settle()
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const learned = await band.find({ type: 'Button', key: 'band-learned' })
  expect(learned?.props?.label).toBe('新学到 2 条')
  const opened = w.opened
  await band.press({ key: 'band-learned' })
  expect(w.opened, 'the press opens the board').toBe(opened + 1)
  await band.unmount()
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'on the flow tab, its flow unfolded: the practice listed under its step').toContain('修之前先读引擎契约')
  expect(words).toContain('新增')
  // As the design has it: a step is a block with a bar down its left edge and who judges it as a chip; its practices
  // inside it, each its tag, its words and (dim) where it came from, with 改成规定, × and ⋯ beside them as buttons.
  let tree = (await pane.drawn()) as unknown as Drawn
  const fix = findKey(tree, 'step-bugfix-fix') as Drawn
  const first = (fix.children ?? [])[0] as Drawn
  expect([first.props?.position, ((first.children ?? [])[0] as Drawn).type], 'the bar, laid over the block').toEqual(['absolute', 'Svg'])
  expect(holds(fix, 'practice-rule-p1') && holds(fix, 'practice-rule-p2'), 'its practices in its block').toBe(true)
  expect(shown(findKey(tree, 'practice-p2') as Drawn).join(' ')).toBe('做法： 一版只试一个猜测，几个猜测混在一起就不知道是哪个修好的 — 10-22 页签连死四次 [改成规定] [⋯]')
  expect(shown(findKey(tree, 'practice-p1') as Drawn).join(' ')).toBe('新增： 修之前先读引擎契约 [改成规定] [×] [⋯]')
  const buttons = (el: Drawn | string): Drawn[] => typeof el === 'string' ? [] : el.type === 'Button' ? [el] : (el.children ?? []).flatMap(buttons)
  expect(buttons(findKey(tree, 'practice-p1') as Drawn).map((b) => [keyOf(b), b.props?.plain]), 'buttons, not words').toEqual([['practice-rule-p1', undefined], ['practice-delete-p1', undefined], ['manual-menu-practice:p1', undefined]])
  // Its heading: the press that folds its practices back, an icon whose name shows under the pointer, then ⋯.
  const head = findKey(tree, 'manual-bugfix') as Drawn
  expect(buttons(head).map((b) => keyOf(b)), 'the icon, then ⋯').toEqual(['manual-fold-bugfix', 'manual-menu-flow:bugfix'])
  expect([hasSvg(head, 'gather'), JSON.stringify(findKey(tree, 'manual-fold-bugfix-icon')).includes('"收起做法"')], 'unfolded: chevrons together, named 收起做法').toEqual([true, true])
  // A practice for every time, under 通用化做法: a block of its own with the bar, drawn as a step's practices are.
  const block = findKey(tree, 'practice-p3-block') as Drawn
  const top = (block.children ?? [])[0] as Drawn
  expect([top.props?.position, ((top.children ?? [])[0] as Drawn).type], 'the bar, laid over the block').toEqual(['absolute', 'Svg'])
  expect(holds(block, 'practice-delete-p3')).toBe(true)
  expect(shown(findKey(tree, 'practice-p3') as Drawn).join(' ')).toBe('新增： 长时间跑的命令给每条命令设超时 — 11-01 卡了十多分钟 [×] [⋯]')
  // Fewer elements than the row of 0.3.13 (ten): its box, the words in theirs with the tag and where it came from, two presses.
  expect(nodesOf(findKey(tree, 'practice-p2') as Drawn)).toBe(9)
  // ⋯ opens the rest under the practice, inside the step's block: its layer, sharing, 取消.
  await pane.press({ key: 'manual-menu-practice:p2' })
  await pane.unmount()
  const again = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  tree = (await again.drawn()) as unknown as Drawn
  const menu = findKey(tree, 'manual-menu-row-practice:p2') as Drawn
  expect(buttons(menu).map((b) => keyOf(b))).toEqual(['practice-layer-p2', 'practice-watch-p2', 'practice-share-p2', 'manual-menu-close-practice:p2'])
  expect(holds(findKey(tree, 'step-bugfix-fix') as Drawn, 'practice-layer-p2')).toBe(true)
  await again.press({ key: 'practice-layer-p2' })
  await again.unmount()
  const closed = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(findKey((await closed.drawn()) as unknown as Drawn, 'manual-menu-row-practice:p2'), 'an entry pressed closes the menu').toBeUndefined()
  // The icon pressed folds the flow back, as the menu's entry did: with no work on its way, into the line of flows with none.
  await closed.press({ key: 'manual-fold-bugfix' })
  await closed.unmount()
  const folded = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  tree = (await folded.drawn()) as unknown as Drawn
  expect([findKey(tree, 'manual-bugfix'), holds(tree, 'manual-idle-bugfix')], 'folded: back among the flows with none on the way').toEqual([undefined, true])
  // Last on that line a + (its name 导入参考 under the pointer); no field to import a reference until it is pressed.
  const idle = findKey(tree, 'manual-idle') as Drawn
  expect([holds(idle, 'manual-import'), hasSvg(idle, 'plus'), JSON.stringify(findKey(tree, 'manual-import-icon')).includes('"导入参考"'), findKey(tree, 'import-reference')]).toEqual([true, true, true, undefined])
  await folded.press({ key: 'manual-import' })
  await folded.unmount()
  const importing = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  tree = (await importing.drawn()) as unknown as Drawn
  expect((findKey(tree, 'import-reference') as Drawn | undefined)?.type, 'pressed: the field under the line').toBe('Input')
  // The field reads with the one reader every import uses: a session's export given here is carried on from in this
  // session, as the sessions tab's 导入 does; a file that is no gemworks export says what can be imported.
  w.files.set(`${HOME}/Downloads/session-other-aa.geml`, SESSION_EXPORT('other-aaaa', '比较两次调研的接口'))
  await importing.input({ key: 'import-reference', text: '~/Downloads/session-other-aa.geml' })
  expect(filled.at(-1)).toBe(`接着会话 other-aa 往下做，它导出的提问、回答和决定：@"${HOME}/Downloads/session-other-aa.geml"\n`)
  w.files.set(`${HOME}/notes.geml`, '=== meta\ntitle = "笔记"\n===\n')
  await importing.input({ key: 'import-reference', text: '~/notes.geml' })
  expect(w.toasts.at(-1)).toBe(`认不出这份导出：${HOME}/notes.geml（能导入的是导出的会话、导出的流程，或另一个项目的 .gemworks/）`)
  await importing.unmount()
})

test('通用化做法, 75 of them: open by default, a page of 20 and a press for the next, so the desktop pane stays one it can draw', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  // As many as a project had when unfolding them drew nothing (1,152 elements): long words and where each came from.
  w.practices = { list: Array.from({ length: 75 }, (_, n) => ({ id: `a${n}`, flow: '*', step: '*', text: `第 ${n} 条：改界面交付前按前端常规自查，点了立刻响应、加载提示、整行可点、对齐`, why: `11-${String(n % 28 + 1).padStart(2, '0')} 他说又被卡住了`, at: '2026-10-01T00:00:00.000Z', by: n % 3 === 0 ? 'memory' : 'model', layer: n % 2 === 0 ? 'personal' : 'project' })), memoryMoved: true }
  const clock = await start($, on)
  await clock.settle()
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await mount()
  await pane.press({ key: 'tab-flow' })
  await clock.settle()
  await pane.unmount()
  pane = await mount()
  const count = (el: Drawn | string): number => (typeof el === 'string' ? 1 : 1 + (el.children ?? []).reduce((n, c) => n + count(c), 0))
  let tree = (await pane.drawn()) as unknown as Drawn
  expect(count(tree), 'open: a page, not all 75').toBeLessThan(1_100)
  expect([findKey(tree, 'practice-a0') !== undefined, findKey(tree, 'practice-a19') !== undefined, findKey(tree, 'practice-a20')], 'the first 20').toEqual([true, true, undefined])
  expect((findKey(tree, 'manual-anywhere-more') as Drawn | undefined)?.props?.label).toBe('再看 20 条（共 75）')
  await pane.press({ key: 'manual-anywhere-more' })
  await pane.unmount()
  pane = await mount()
  tree = (await pane.drawn()) as unknown as Drawn
  expect([findKey(tree, 'practice-a19'), findKey(tree, 'practice-a20') !== undefined], 'the next 20, the first folded away').toEqual([undefined, true])
  expect((findKey(tree, 'manual-anywhere-first') as Drawn | undefined)?.props?.label).toBe('前 20 条已收起 · 回到开头')
  expect(count(tree), 'never more than a page').toBeLessThan(1_100)
  // Folded and unfolded again: the first page.
  await pane.press({ key: 'manual-fold-anywhere' })
  await pane.unmount()
  pane = await mount()
  expect(findKey((await pane.drawn()) as unknown as Drawn, 'practice-a20'), 'folded').toBeUndefined()
  await pane.press({ key: 'manual-fold-anywhere' })
  await pane.unmount()
  pane = await mount()
  expect(findKey((await pane.drawn()) as unknown as Drawn, 'practice-a0'), 'unfolded again: from the start').toBeDefined()
  await pane.unmount()
})

test('the band offers the board whenever there is a workflow, nothing waiting or not; a press opens it', async ($, on) => {
  const w = world(on)
  await start($, on)
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect((await band.findAll({ type: 'Button' })).map((b) => b.key), 'the mark and the title are presses too: the board, the work items').toEqual(['band-mark-open', 'title', 'board'])
  const opened = w.opened
  await band.press({ key: 'board' })
  expect(w.opened).toBe(opened + 1)
  await band.unmount()
  // The mark opens it too, on every surface.
  for (const surface of ['terminal', 'desktop'] as const) {
    const again = await $.ui.mount({ plugin: 'gemworks', surface, component: 'AbovePrompt', props: BAND })
    const before = w.opened
    await again.press({ key: 'band-mark-open' })
    expect(w.opened, surface).toBe(before + 1)
    await again.unmount()
  }
})

test('a tab whose rows cannot be drawn says why in its place; the tab bar still switches, to the other tabs and back', async ($, on) => {
  const w = world(on)
  w.items = [{ id: 'feat/broken', state: 'build', rev: 1, at: '2026-10-12T08:00:00Z', paused: false, depends: 'not a list' as never }]
  await start($, on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const pane = await $.ui.mount({ plugin: 'gemworks', surface, component: 'Pane', requestId: 'gemworks-board', props: PANE })
    const words = async (): Promise<string> => shown((await pane.drawn()) as unknown as Drawn).join(' ')
    expect(await words(), surface).toMatch(/gemworks：工作项画不出来（/)
    await pane.press({ key: 'tab-tools' })
    expect(await words(), `${surface}: the other tabs draw`).toMatch(/跑测试/)
    expect(await words()).not.toMatch(/画不出来/)
    await pane.press({ key: 'tab-items' })
    expect(await words(), `${surface}: and back`).toMatch(/gemworks：工作项画不出来（/)
    await pane.unmount()
  }
})

test('the tools tab: every tool name, in every group, sits in one column of one width, so the uses line up across 命令行, 文件 and the rest', async ($, on) => {
  world(on)
  await start($, on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const pane = await $.ui.mount({ plugin: 'gemworks', surface, component: 'Pane', requestId: 'gemworks-board', props: PANE })
    await pane.press({ key: 'tab-tools' })
    const rows: Drawn[] = []
    const walk = (el: Drawn | string): void => { if (typeof el === 'string') return; if (el.type === 'Box' && /^tool-(?!search$)/.test(String(keyOf(el)))) rows.push(el); (el.children ?? []).forEach(walk) }
    walk((await pane.drawn()) as unknown as Drawn)
    const widths = rows.map((r) => (r.children?.find((c): c is Drawn => typeof c !== 'string' && c.type === 'Box'))?.props?.width)
    const keys = rows.map((r) => String(keyOf(r)))
    expect(['tool-Bash(npm test)', 'tool-Read'].every((k) => keys.includes(k)), `${surface}: tools of both groups in ${keys.join(', ')}`).toBe(true)
    expect(new Set(widths).size, `${surface}: one width ${JSON.stringify(widths)}`).toBe(1)
    expect(Number(widths[0]), surface).toBeGreaterThan(0)
    await pane.unmount()
  }
})

test('the probe: where prompt.compose reaches the engine (its bare-named sections are there), the first prompt carries no standing instructions', async ($, on) => {
  world(on)
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => { contexts.push(e.context); return { text: e.text } })
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'You are Claude.', scope: 'session' as const }, { id: 'acme:policy', text: '…', scope: 'session' as const }] }))
  await start($, on)
  await $.prompt.submit({ text: '开始', wait: false, origin: COMPOSER })
  expect((contexts.at(-1) ?? []).filter((x) => x.startsWith('Gemworks: '))).toEqual([])
})

test('the probe: a plugin above keeps prompt.compose (only its own sections come back), so the first prompt carries the standing instructions', async ($, on) => {
  world(on)
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => { contexts.push(e.context); return { text: e.text } })
  on('prompt.compose', () => ({ sections: [{ id: 'cc-plugin-sec-default:policy', text: '…', scope: 'session' as const }] }))
  await start($, on)
  await $.prompt.submit({ text: '开始', wait: false, origin: COMPOSER })
  expect((contexts.at(-1) ?? []).filter((x) => x.startsWith('Gemworks: ')).length).toBe(2)
})

test("a conversation's first prompt carries the standing instructions (the other sessions, the ask tool), once; again after a /clear and after a compaction; never once the system prompt carried them", async ($, on) => {
  world(on)
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => { contexts.push(e.context); return { text: e.text } })
  // The engine's own ends, compactions and compositions, beneath the plugin.
  on('session.end', ($, e) => ({ sessionId: e.sessionId }))
  on('session.compact', ($, e) => ({ messages: e.messages }))
  on('prompt.compose', () => ({ sections: [] }))
  await start($, on)
  const standing = (): string[] => (contexts.at(-1) ?? []).filter((s) => s.startsWith('Gemworks: ')).map((s) => s.slice(0, 33))
  await $.prompt.submit({ text: '开始', wait: false, origin: COMPOSER })
  expect(standing()).toEqual(['Gemworks: this project is worked ', 'Gemworks: when a turn ends asking'])
  await $.prompt.submit({ text: '继续', wait: false, origin: COMPOSER })
  expect(standing(), 'told once').toEqual([])
  await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })
  await $.prompt.submit({ text: '重新开始', wait: false, origin: COMPOSER })
  expect(standing().length, 'after a /clear: again').toBe(2)
  await $.session.compact({ trigger: 'auto', messages: [{ role: 'user', text: '开始', toolUses: [] }] })
  await $.prompt.submit({ text: '压缩后', wait: false, origin: COMPOSER })
  expect(standing().length, 'after a compaction: again').toBe(2)
  const composed = await $.prompt.compose({ model: 'claude', promptModel: 'claude', surfaces: ['terminal'], tools: [], outputStyle: null, traits: [] })
  expect(composed.sections.map((x) => x.id).filter((id) => id.startsWith('gemworks:'))).toEqual(['gemworks:sessions', 'gemworks:ask'])
  await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })
  await $.prompt.submit({ text: '再来', wait: false, origin: COMPOSER })
  expect(standing(), 'the system prompt carries them: the prompt does not').toEqual([])
})

test('the version that runs is the one the board says; one synced and not loaded is a reload due, with both versions', async ($, on) => {
  const w = world(on)
  w.manifest = '0.2.32'
  w.synced = '0.2.35'
  await start($, on)
  expect(await bandText($)).toMatch(/待重载：0\.2\.35（运行 0\.2\.32）/)
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'the header: the version running, then the one synced').toMatch(/0\.2\.32 已同步 0\.2\.35/)
  await pane.unmount()
  w.synced = '0.2.32'
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  expect(await bandText($), 'the same version: nothing to reload').not.toMatch(/待重载/)
})

test('the light flows are read again when the plugin is another version (the session\'s state outlives the code, and the new code may ship other flows) or a file of the project\'s own flows changed', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.manifest = '0.3.0'
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  const clock = await start($, on)
  await clock.settle()
  const flowTab = async (): Promise<string> => {
    const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
    await pane.press({ key: 'tab-flow' })
    const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
    await pane.unmount()
    return words
  }
  expect(await flowTab()).not.toContain('热修')
  w.files.set(`${ROOT}/.geml/coach/hotfix.geml`, BUGFIX_JUDGED.replaceAll('bugfix', '热修'))
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(await flowTab(), 'a file of the project\'s own flows added: read again, at the same version').toContain('热修')
  w.shipped.set('/flows/starter/docs.geml', BUGFIX_JUDGED.replaceAll('bugfix', '新文档'))
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(await flowTab(), 'a reload as the same version: the flows it ships read once a session').not.toContain('新文档')
  w.manifest = '0.3.1'
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(await flowTab(), 'a reload as another version: read again').toContain('新文档')
})

test('a reload with the board still up opens it again, so this module draws it and its presses work; a dialog left up is closed', async ($, on) => {
  const w = world(on)
  const pane = (id: string) => ({ id, title: id, isShown: true, isFocused: false, isPlaced: true })
  let up = [pane('gemworks-board'), pane('gemworks-dialog')]
  on('ui.panes', () => ({ value: up }))
  await start($, on)
  expect(w.opened, 'the board, opened anew').toBe(1)
  expect(w.closed, 'the board closed first (an open id only retitles), the dialog closed').toEqual(['gemworks-board', 'gemworks-dialog'])
  up = []
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  expect(w.opened, 'nothing up: nothing opened').toBe(1)
})

test('a session started (or reloaded) in a subdirectory of the checkout works from the checkout\'s top', async ($, on) => {
  const w = world(on)
  w.gitEntries.add(`${ROOT}/.git`)
  const clock = mock.clock(on)
  await $.session.start({ cwd: `${ROOT}/integrations/gemworks`, surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect([...new Set(w.sent.map((r) => r.root))], 'every request from the top, where .geml/ is').toEqual([ROOT])
})

test('the board opens on its press: a board not read yet is read behind the open pane, which says so meanwhile', async ($, on) => {
  const w = world(on)
  w.boardless = true
  const clock = await start($, on)
  w.boardless = false
  let release = (): void => undefined
  w.holdBoard = new Promise<void>((r) => { release = r })
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const before = w.opened
  const boards = w.sent.filter((r) => r.op === 'board').length
  const pressing = band.press({ key: 'board' })
  await clock.advance(1)
  expect(w.opened, 'open at once, the board still being read').toBe(before + 1)
  expect(w.sent.filter((r) => r.op === 'board').length, 'its read not answered yet').toBe(boards)
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' ')).toMatch(/正在读取看板…/)
  release()
  await pressing
  await clock.advance(1)
  expect(w.sent.filter((r) => r.op === 'board').length).toBe(boards + 1)
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' ')).not.toMatch(/正在读取看板…/)
  await pane.unmount()
  await band.unmount()
})

test('pause and resume: no button on the board header; /gemworks pause holds it, the band says so and offers only resume', async ($, on) => {
  const w = world(on)
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Button', key: 'pause' }), 'no pause on the header').toBeUndefined()
  expect((await $.command.run({ command: 'gemworks', args: 'pause', origin: COMPOSER, presentation: PRESENTATION })).text).toMatch(/^已暂停。\n/)
  expect(w.sent.filter((r) => r.op === 'pause')).toHaveLength(1)
  expect(await pane.find({ type: 'Text', text: 'build · 已暂停' })).toBeDefined()
  expect(await pane.find({ type: 'Button', key: 'resume' }), 'no resume on the header either: the band has it').toBeUndefined()
  expect(await bandText($)).toBe('» 已暂停 feat/x · 阶段不变，照常记录 [继续] [看板]')
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect((await band.findAll({ type: 'Button' })).map((b) => b.key)).toEqual(['band-mark-open', 'title', 'resume', 'board'])
  await band.press({ key: 'resume' })
  expect(w.sent.filter((r) => r.op === 'resume')).toHaveLength(1)
  expect(await band.find({ type: 'Text', text: /已暂停/ })).toBeUndefined()
  await band.unmount()
  await pane.unmount()
  expect((await $.command.run({ command: 'gemworks', args: 'pause', origin: COMPOSER, presentation: PRESENTATION })).text).toMatch(/^已暂停。\n/)
  expect((await $.command.run({ command: 'gemworks', args: 'resume', origin: COMPOSER, presentation: PRESENTATION })).text).toMatch(/^已继续。\n/)
})

test('the about dialog names the Claude Code the session runs in, as session.version() gives it', async ($, on) => {
  world(on)
  on('session.version', () => ({ value: { version: '2.1.340', base: '2.1.340', builtAt: '2026-11-20T00:00:00Z' } }))
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await board.press({ key: 'dialog-about' })
  await board.unmount()
  const about = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '关于' } })
  const texts = (await about.findAll({ type: 'Text' })).map((x) => x.text).join(' | ')
  expect(await about.find({ type: 'Text', text: 'Claude Code' }), texts).toBeDefined()
  expect(await about.find({ type: 'Text', text: '2.1.340' }), texts).toBeDefined()
  // An engine with every call the module needs: the band says nothing about it.
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Text', text: /改了插件接口/ })).toBeUndefined()
})

test('the upgrade dialog gives Claude Code its own update command, and says the next session loads it', async ($, on) => {
  world(on)
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await board.press({ key: 'dialog-upgrade' })
  await board.unmount()
  const upgrade = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '升级' } })
  const texts = (await upgrade.findAll({ type: 'Text' })).map((x) => x.text).join(' | ')
  expect(/claude plugin update gemworks/.test(texts), texts).toBe(true)
  expect(/更新后下一个会话生效/.test(texts), texts).toBe(true)
  expect(/git -C|重启/.test(texts), 'nothing of a host that restarts').toBe(false)
})

test('a setting changed in another session reaches this one: at the next prompt, and within five seconds while it draws', async ($, on) => {
  const w = world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await board.press({ key: 'dialog-settings' })
  await board.unmount()
  const dialog = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '设置' } })
  expect(await dialog.find({ type: 'Button', key: 'set-trace.enabled' })).toMatchObject({ text: '[ ] 记录看板的点击和画面' })
  // Another session turns the diagnosis on: it writes the store every session shares.
  w.store.set('settings', { ...(w.store.get('settings') as object ?? {}), trace: { enabled: true } })
  await clock.advance(6_000)
  await dialog.redraw()
  expect(await dialog.find({ type: 'Button', key: 'set-trace.enabled' }), 'read again from the store after five seconds').toMatchObject({ text: '[x] 记录看板的点击和画面' })
  // And off again, then a prompt: read at once, with no wait.
  w.store.set('settings', { ...(w.store.get('settings') as object), trace: { enabled: false } })
  await send($, 'go on')
  await dialog.redraw()
  expect(await dialog.find({ type: 'Button', key: 'set-trace.enabled' }), 'a prompt reads the store again').toMatchObject({ text: '[ ] 记录看板的点击和画面' })
  await dialog.unmount()
})

test('the settings dialog: a toggle is kept in the store and read back at the next start; the language changes the words', async ($, on) => {
  const w = world(on)
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await board.press({ key: 'dialog-settings' })
  expect(w.opened).toBe(2)
  await board.unmount()
  const desk = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '设置' } })
  expect(await desk.find({ type: 'Button', key: 'set-notify.stage' }), 'the desktop app lets no plugin notify: no switch that does nothing').toBeUndefined()
  expect(await desk.find({ type: 'Button', key: 'set-judge.enabled' })).toBeDefined()
  await desk.unmount()
  const dialog = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '设置' } })
  expect(await dialog.find({ type: 'Button', key: 'set-notify.stage' }), 'a strict workflow is open here: its stage changes are a switch').toMatchObject({ text: '[ ] 阶段变更时提醒' })
  await dialog.press({ key: 'set-notify.stage' })
  expect(w.store.get('settings')).toMatchObject({ notify: { inbox: true, confirm: true, refusal: true, stage: true } })
  expect(await dialog.find({ type: 'Button', key: 'set-notify.stage' })).toMatchObject({ text: '[x] 阶段变更时提醒' })
  expect(await dialog.find({ type: 'Button', key: 'set-notify.confirm' })).toMatchObject({ text: '[x] 工作项到了要你确认的一步' })
  expect(await dialog.find({ type: 'Button', key: 'set-learn.enabled' })).toMatchObject({ text: '[x] 从你的纠正里提议做法和流程步骤' })
  expect(await dialog.find({ type: 'Button', key: 'set-critique.enabled' }), 'the background critique, beside learning, on by default').toMatchObject({ text: '[x] 工作项完成后，在后台请多个视角找问题' })
  expect(await dialog.find({ type: 'Button', key: 'set-trace.enabled' }), 'the diagnosis, last, off by default').toMatchObject({ text: '[ ] 记录看板的点击和画面' })
  const drawn = (await dialog.drawn()) as unknown as Drawn
  const keys = (el: Drawn | string): string[] => typeof el === 'string' ? [] : [String(keyOf(el) ?? ''), ...(el.children ?? []).flatMap(keys)]
  expect(keys(drawn).filter((k) => /^set-/.test(k)).pop(), 'the last switch of the dialog').toBe('set-trace.enabled')
  // A press hands its action on without waiting: the change is in once it has run.
  await dialog.press({ key: 'set-trace.enabled' })
  await clock.settle()
  expect(w.store.get('settings'), 'the switch is the setting /gemworks trace switches').toMatchObject({ trace: { enabled: true } })
  await dialog.press({ key: 'set-trace.enabled' })
  await clock.settle()
  expect(w.store.get('settings')).toMatchObject({ trace: { enabled: false } })
  expect(await dialog.find({ type: 'Text', text: /流程在「流程」页换和调整/ }), 'a sentence that is no setting is gone').toBeUndefined()
  expect((await $.command.run({ command: 'gemworks', args: 'trace on', origin: COMPOSER, presentation: PRESENTATION })).text).toBe('诊断已打开：点击和画面记到 .geml/trace.log')
  expect(w.store.get('settings')).toMatchObject({ trace: { enabled: true } })
  expect((await $.command.run({ command: 'gemworks', args: 'trace off', origin: COMPOSER, presentation: PRESENTATION })).text).toBe('诊断已关闭')
  expect(w.store.get('settings')).toMatchObject({ trace: { enabled: false } })
  expect(await dialog.find({ type: 'Select', key: 'lang' }), 'the language is a pick from a list, as the design draws it').toBeDefined()
  await dialog.select({ key: 'lang', value: 'en' })
  await clock.settle()
  expect(await dialog.find({ type: 'Text', text: 'Desktop notifications' })).toBeDefined()
  expect(await dialog.find({ type: 'Button', key: 'set-notify.stage' })).toMatchObject({ text: '[x] When the stage changes' })
  await dialog.unmount()
  expect(await bandText($)).toBe('» Under way feat/x · build [Board]')
  // The flow tab switches flows: the installed ones, from the bridge, and the bundled ones to add.
  const flows = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await flows.press({ key: 'tab-flow' })
  await flows.press({ key: 'flow-switch' })
  expect(await flows.find({ type: 'Button', key: 'use-dev' }), 'the installed workflows, from the bridge').toBeDefined()
  expect(await flows.find({ type: 'Button', key: 'add-coding' })).toBeDefined()
  await flows.unmount()
})

test('the session tab lists each prompt by day, newest first, with what its turn did, and exports them through the bridge where the person says', async ($, on) => {
  const w = world(on)
  // The export is the session's record, as another session's is: the project's logs are where it reads it.
  w.sessionsDir = LOGS
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  const asked: { question: string; header?: string; options: string[] }[] = []
  let answer = '~/notes'
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; header?: string; options: { label: string }[] }[])[0]!
    asked.push({ question: q.question, header: q.header, options: q.options.map((o) => o.label) })
    return { result: { questions: e.questions, answers: { [q.question]: answer } }, text: answer }
  })
  on('prompt.submit', ($, e) => ({ text: e.text }))
  await start($, on)
  await $.prompt.submit({ text: '把测试补上，然后开 PR。', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'npm test' })
  await $.prompt.submit({ text: '顺手部署一下。', wait: false, origin: COMPOSER })
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await mount()
  expect(await pane.find({ type: 'Text', text: '今天' })).toBeDefined()
  const turns = (await pane.findAll({ type: 'Button' })).filter((b) => String(b.key).startsWith('open-prompt-')).map((b) => b.text)
  expect(turns, 'newest first').toEqual(['顺手部署一下。', '把测试补上，然后开 PR。'])
  expect(await pane.find({ type: 'Text', text: /2 次工具调用 · tests-pass ✓ · 进 #review/ }), 'what the first turn did').toBeDefined()
  expect(await pane.find({ type: 'Text', text: /进行中…/ }), 'the last is still going').toBeDefined()
  // The export sits on this session's heading: a press asks where to, and the record goes there as GEML; no format to pick.
  // The places offered: the person's exports folder first, which every project's 导入 looks in; then the folders there
  // are, Downloads and the desktop where the home has them, else the home itself.
  expect((await pane.findAll({ type: 'Button' })).filter((b) => /^export-own-/.test(String(b.key))), 'no format buttons').toEqual([])
  await pane.press({ key: 'export-own' })
  expect(asked.at(-1)?.options, 'a home with neither folder').toEqual(['导出目录 ~/.gemworks/exports/', '主目录 ~'])
  w.files.set(`${HOME}/Downloads`, '')
  await pane.press({ key: 'export-own' })
  expect(asked.at(-1)?.options).toEqual(['导出目录 ~/.gemworks/exports/', '下载 ~/Downloads'])
  w.files.set(`${HOME}/Desktop`, '')
  await pane.press({ key: 'export-own' })
  expect(asked.at(-1)).toEqual({ question: '把本会话导出到哪？', header: '导出', options: ['导出目录 ~/.gemworks/exports/', '下载 ~/Downloads', '桌面 ~/Desktop'] })
  const exported = w.sent.filter((r) => r.op === 'export').at(-1) as Req
  expect(exported, 'a place typed under Other').toMatchObject({ kind: 'text', format: 'geml', name: 'session-sess-123', to: '~/notes' })
  expect(String(exported['text'])).toMatch(/^=== meta\n/)
  expect(String(exported['text'])).toContain('把测试补上，然后开 PR。')
  expect(String(exported['text']), 'the project it came from: the folder its .geml/ is in').toContain('"project": "app"')
  expect(w.toasts.at(-1)).toBe('已导出 .geml/exports/session-sess-123.geml')
  answer = '下载 ~/Downloads'
  await pane.press({ key: 'export-own' })
  expect(w.sent.filter((r) => r.op === 'export').at(-1), 'an option is its folder').toMatchObject({ to: '~/Downloads' })
  answer = '导出目录 ~/.gemworks/exports/'
  await pane.press({ key: 'export-own' })
  expect(w.sent.filter((r) => r.op === 'export').at(-1), 'the exports folder').toMatchObject({ to: '~/.gemworks/exports' })
  answer = '"/tmp/my exports"'
  await pane.press({ key: 'export-own' })
  expect(w.sent.filter((r) => r.op === 'export').at(-1), 'a path typed in quotes: the quotes off').toMatchObject({ to: '/tmp/my exports' })
  // Under the session, a link to the file the last export wrote, while that file is there.
  const file = `${ROOT}/.geml/exports/session-sess-123.geml`
  w.files.set(file, '')
  await pane.press({ key: 'export-own' })
  expect((await pane.find({ type: 'Button', key: 'exported' }))?.text, 'the file written').toBe('已导出 .geml/exports/session-sess-123.geml')
  // The next press takes it away, whatever that press then does: a skip leaves no line behind.
  answer = '[No preference]'
  await pane.press({ key: 'export-own' })
  expect(await pane.find({ type: 'Button', key: 'exported' }), 'a skip after an export').toBeUndefined()
  // A file moved or deleted since draws no line.
  answer = '导出目录 ~/.gemworks/exports/'
  await pane.press({ key: 'export-own' })
  expect(await pane.find({ type: 'Button', key: 'exported' }), 'exported again').toBeDefined()
  w.files.delete(file)
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Button', key: 'exported' }), 'its file gone').toBeUndefined()
  // Typed text is a place only when it is a path. The desktop answers a skip, a dismissal and a message sent instead with
  // sentences of its own; neither they nor a bare word export anything.
  const before = w.sent.filter((r) => r.op === 'export').length
  for (const a of ['[No preference]', '[User dismissed — do not proceed, wait for next instruction]', '[User did not answer this question — they sent a message instead. Treat that message as their response; do not re-ask.]', '无偏好', 'notes']) {
    answer = a
    await pane.press({ key: 'export-own' })
  }
  expect(w.sent.filter((r) => r.op === 'export').length, 'nothing exported').toBe(before)
  for (const a of ['~', './out', '../out', '/tmp/out', 'D:\\out']) {
    answer = a
    await pane.press({ key: 'export-own' })
    expect(w.sent.filter((r) => r.op === 'export').at(-1), `${a}: a path`).toMatchObject({ to: a })
  }
  await pane.unmount()
})

test("导入 on this session's heading: the newest session exports where exports go, each by its first prompt, this session's own left out; the one picked is named in the prompt box and nothing is sent; a path typed under Other is read by the same reader", async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  const filled: string[] = []
  const sent: string[] = []
  on('prompt.submit', ($, e) => { if (e.origin.kind === 'plugin') sent.push(e.text); return { text: e.text } })
  on('prompt.fill', ($, e) => { filled.push(e.text); return { isFilled: true, box: { text: e.text, cursor: e.text.length } } })
  const asked: { question: string; header?: string; options: string[] }[] = []
  let answer = ''
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; header?: string; options: { label: string }[] }[])[0]!
    asked.push({ question: q.question, header: q.header, options: q.options.map((o) => o.label) })
    return { result: { questions: e.questions, answers: { [q.question]: answer } }, text: answer }
  })
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  // A new session, with no turn yet, is where an import is wanted: 导入 is on its heading.
  await pane.press({ key: 'import-session' })
  expect([asked, w.toasts.at(-1)], 'nothing exported anywhere: no dialog').toEqual([[], '没找到导出的会话（找过 ~/.gemworks/exports/、.geml/exports/、下载、桌面）'])
  const project = `${ROOT}/.geml/exports`
  w.files.set(`${project}/session-other-aa.geml`, SESSION_EXPORT('other-aaaa', '比较两次调研的接口'))
  w.files.set(`${project}/session-sess-123.geml`, SESSION_EXPORT('sess-1234567890', '本会话自己的'))
  w.files.set(`${project}/session-notes.geml`, 'just notes')
  w.files.set(`${project}/flow-bugfix.geml`, '=== meta\ntitle = "修 bug"\n===\n')
  w.files.set(`${HOME}/Downloads/session-third-bb.geml`, SESSION_EXPORT('third-bbbb', '迁库盘点'))
  answer = '「比较两次调研的接口」 · 2 轮 · .geml/exports'
  await pane.press({ key: 'import-session' })
  expect(asked.at(-1)).toEqual({ question: '把哪个导出的会话接到本会话？', header: '导入', options: ['「比较两次调研的接口」 · 2 轮 · .geml/exports', '「迁库盘点」 · 2 轮 · ~/Downloads'] })
  expect(filled.at(-1)).toBe(`接着会话 other-aa 往下做，它导出的提问、回答和决定：@"${project}/session-other-aa.geml"\n`)
  expect(w.toasts.at(-1)).toBe('已放进输入框，补上接下来要做的再发出')
  // A path typed under Other: from the home, read as any import reads.
  answer = '~/Downloads/session-third-bb.geml'
  await pane.press({ key: 'import-session' })
  expect(filled.at(-1)).toBe(`接着会话 third-bb 往下做，它导出的提问、回答和决定：@"${HOME}/Downloads/session-third-bb.geml"\n`)
  const before = filled.length
  for (const [typed, toast] of [
    ['~/gone.geml', `读不了 ${HOME}/gone.geml`],
    [`${project}/session-notes.geml`, `认不出这份导出：${project}/session-notes.geml（能导入的是导出的会话、导出的流程，或另一个项目的 .gemworks/）`],
    [`${project}/session-sess-123.geml`, '这是本会话自己的导出'],
  ] as const) {
    answer = typed
    await pane.press({ key: 'import-session' })
    expect(w.toasts.at(-1), typed).toBe(toast)
  }
  // The desktop's sentence for a skip is no path: nothing happens.
  answer = '[No preference]'
  await pane.press({ key: 'import-session' })
  expect(filled.length, 'nothing more filled').toBe(before)
  // A path typed in quotes, as a copied path comes, or as an @-mention: the quotes off. One from the project needs no ./.
  for (const [typed, path] of [
    [`"${HOME}/Downloads/session-third-bb.geml"`, `${HOME}/Downloads/session-third-bb.geml`],
    ['@"~/Downloads/session-third-bb.geml"', `${HOME}/Downloads/session-third-bb.geml`],
    ['.geml/exports/session-other-aa.geml', `${ROOT}/.geml/exports/session-other-aa.geml`],
  ] as const) {
    answer = typed
    await pane.press({ key: 'import-session' })
    expect(filled.at(-1), typed).toBe(`接着会话 ${path.includes('other') ? 'other-aa' : 'third-bb'} 往下做，它导出的提问、回答和决定：@"${path}"\n`)
  }
  // The person's exports folder, which every project's export offers first, is looked in first: an export there from
  // another project says that project. A session exported more than once shows once, by its newest export; a gemworks
  // notice pasted in as its first prompt is passed over.
  const shared = `${HOME}/.gemworks/exports`
  const from = (text: string, project: string): string => text.replace('"host": "claude-code"', `"host": "claude-code",\n  "project": "${project}"`)
  w.files.set(`${shared}/session-dgwh-cc.geml`, from(SESSION_EXPORT('dgwh-cccc', 'gemworks: 导出失败：没有工作流'), 'dgwh'))
  w.mtimes.set(`${shared}/session-dgwh-cc.geml`, 3)
  w.files.set(`${HOME}/Downloads/session-dgwh-cc.geml`, SESSION_EXPORT('dgwh-cccc', '旧的那份'))
  w.mtimes.set(`${HOME}/Downloads/session-dgwh-cc.geml`, 1)
  answer = '「继续」 · 2 轮 · dgwh'
  await pane.press({ key: 'import-session' })
  expect(asked.at(-1)?.options).toEqual(['「继续」 · 2 轮 · dgwh', '「比较两次调研的接口」 · 2 轮 · .geml/exports', '「迁库盘点」 · 2 轮 · ~/Downloads'])
  expect(filled.at(-1)).toBe(`接着会话 dgwh-ccc 往下做，它导出的提问、回答和决定：@"${shared}/session-dgwh-cc.geml"\n`)
  expect(sent, 'an import sends nothing: the person adds what to do next').toEqual([])
  await pane.unmount()
})

test('the session tab: a prompt learns its row once the host stored it, a press scrolls the conversation to it, and 从这里拆分 / 删除 hand the turn to the model with the split-session skill after a yes', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  const session = mock.session(on)
  const prompted = pressSends(on)
  const asked: string[] = []
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; options: { label: string }[] }[])[0]!
    asked.push(q.question)
    return { result: { questions: e.questions, answers: { [q.question]: q.options[0]!.label } }, text: q.options[0]!.label }
  })
  await start($, on)
  // The engine stores each prompt as a row of the transcript once it entered: the hook learns the row's id there.
  const stored: string[] = []
  for (const [text, uuid] of [['把测试补上，然后开 PR。', 'row-aaaa'], ['顺手部署一下。', 'row-bbbb']] as const) {
    await $.prompt.submit({ text, wait: false, origin: COMPOSER })
    await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text }] }, door: 'prompt', origin: COMPOSER, uuid })
    stored.push(uuid)
  }
  expect(session.appended().filter((r) => r.door === 'prompt').map((r) => r.uuid), 'the rows the host stored').toEqual(stored)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const picks = (await pane.findAll({ type: 'Button' })).filter((b) => String(b.key).startsWith('open-prompt-'))
  expect(picks).toHaveLength(2)
  // The oldest turn, drawn last: the scroll to it stands at its right, named; what can be done to it waits under it, unfolded.
  const id = String(picks[1]!.key).slice('open-prompt-'.length)
  expect((await pane.find({ type: 'Button', key: `locate-${id}` }))?.text, 'the scroll stands on the row').toBe('跳转')
  expect(await pane.find({ type: 'Button', key: `split-${id}` }), 'no split or delete on a folded row').toBeUndefined()
  await pane.press({ key: `locate-${id}` })
  // A transcript row is the surface's to move: the test host has none, so the module reports why nothing moved.
  expect(w.toasts.at(-1)).toBe('对话没有滚到那一处：no implementation for ui.scroll')
  await pane.press({ key: `open-prompt-${id}` })
  await pane.unmount()
  const opened = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect((await opened.findAll({ type: 'Button' })).filter((b) => [`split-${id}`, `remove-${id}`].includes(String(b.key))).map((b) => b.text), 'the card under the unfolded turn').toEqual(['拆成新会话', '删除这一轮'])
  await opened.press({ key: `split-${id}` })
  expect(asked.at(-1)).toBe('把这一轮及之后的轮次拆到新会话？最后一轮留下，会先备份；重启应用后生效。')
  expect(prompted).toHaveLength(1)
  expect(prompted[0]).toContain('/skills/split-session/split-session.mjs')
  expect(prompted[0]).toContain('「把测试补上，然后开 PR。」')
  expect(prompted[0]).toContain('最后一轮除外')
  await opened.press({ key: `remove-${id}` })
  expect(asked.at(-1), '删除 deletes: it says so').toBe('删除这一轮？会先备份，可恢复；重启应用后才看不到。')
  expect(prompted[1]).toContain('用 remove 只删掉这一轮（不建新会话）')
  expect(w.toasts.filter((x) => x === '已交给模型，结果看对话')).toHaveLength(2)
  await opened.press({ key: 'export-own' })
  expect(asked.at(-1), 'the export asks where to').toBe('把本会话导出到哪？')
  const exported = w.sent.filter((r) => r.op === 'export').at(-1) as Req
  const index = /^=== data \{#session format=json\}\n([\s\S]*?)\n===$/m.exec(String(exported['text']))
  expect((JSON.parse(index![1]!) as { turns: { uuid?: string }[] }).turns.map((p) => p.uuid), 'the export carries the rows\' ids, learnt after the log was written').toEqual(stored)
  await opened.unmount()
})

test('a finished call does not wait on a slow bridge: its result goes on after two seconds, and the evidence is still recorded', async ($, on) => {
  const w = world(on)
  let release = (): void => undefined
  w.hold = new Promise<void>((r) => { release = r })
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'all green', stderr: '', interrupted: false }, text: 'all green' }))
  const clock = await start($, on)
  const call = $.tool.call({ tool: 'Bash', tool_use_id: 'slow-1', command: 'npm test' })
  await clock.advance(2_000)
  const done = await call
  expect(done.text, 'the result as it was, nothing waited for').toBe('all green')
  expect(w.sent.some((r) => r.op === 'after' && r.callId === 'slow-1'), 'not answered yet').toBe(false)
  release()
  await clock.advance(1)
  expect(w.sent.some((r) => r.op === 'after' && r.callId === 'slow-1'), 'the evidence still went in').toBe(true)
})

test('a merged work item still checked out is a card on the items tab: 收尾 asks first, then hands the model the steps with git\'s own checks; 先留着 puts it away', async ($, on) => {
  const w = world(on)
  w.items = [{ id: 'feat/runtime', state: 'build', rev: 2, at: '2026-10-09T09:00:00Z', paused: false, end: 'merged', worktree: '../geml-agent-runtime', commits: 13, pr: { number: 32, state: 'merged' } }]
  const prompted = pressSends(on)
  const asked: string[] = []
  let reply = '取消'
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string }[])[0]!
    asked.push(q.question)
    return { result: { questions: e.questions, answers: { [q.question]: reply } }, text: reply }
  })
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Text', text: 'feat/runtime 已合并' })).toBeDefined()
  await pane.press({ key: 'close-go-feat/runtime' })
  expect(asked.at(-1)).toBe('删掉 worktree ../geml-agent-runtime 和分支 feat/runtime？提交都在 main 里才删，远端分支不动。')
  expect(prompted, 'cancelled: nothing handed over').toEqual([])
  reply = '收尾'
  await pane.press({ key: 'close-go-feat/runtime' })
  expect(prompted).toHaveLength(1)
  expect(prompted[0]).toContain('git branch --merged')
  expect(prompted[0]).toContain('git worktree remove ../geml-agent-runtime（不加 --force')
  expect(prompted[0]).toContain('git branch -d feat/runtime（用 -d，不用 -D）')
  await pane.press({ key: 'close-keep-feat/runtime' })
  expect(await pane.find({ type: 'Text', text: 'feat/runtime 已合并' }), 'left as it is: the card is gone').toBeUndefined()
  await pane.unmount()
})

test('share: where it stands is shown to select on the desktop (no clipboard there) and copied on the terminal; the journal goes as a file, its place a link on the board; a flow is a light one or the strict workflow', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX)
  const clock = await start($, on)
  await clock.advance(1)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await board.press({ key: 'dialog-share' })
  await board.unmount()
  const dialog = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '分享' } })
  expect(await dialog.find({ type: 'Text', text: 'feat/x · 开发流程 · build' }), 'the preview').toBeDefined()
  expect(await dialog.find({ type: 'Button', key: 'how-copy' })).toMatchObject({ text: '显示文字' })
  await dialog.press({ key: 'share-go' })
  expect(w.copied, 'the desktop gives a plugin no clipboard: nothing pretends to copy').toEqual([])
  expect(await dialog.find({ type: 'Text', text: '选中后复制' }), 'the text is shown to select instead').toBeDefined()
  const term = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-dialog', props: { ...PANE, title: '分享' } })
  await term.press({ key: 'share-go' })
  await term.unmount()
  expect(w.copied, 'the terminal copies: nothing waits and nothing was made yet, the one line').toEqual(['feat/x · 开发流程 · build'])
  await dialog.press({ key: 'what-journal' })
  await dialog.press({ key: 'how-file' })
  await dialog.press({ key: 'share-go' })
  expect(w.sent.filter((r) => r.op === 'export').at(-1)).toMatchObject({ kind: 'journal', format: 'geml', strip: true })
  await dialog.press({ key: 'what-flow' })
  expect(await dialog.find({ type: 'Button', key: 'flow-bugfix' }), 'the light flows are offered, the first picked').toMatchObject({ text: 'bugfix' })
  await dialog.press({ key: 'share-go' })
  expect(w.sent.filter((r) => r.op === 'export').at(-1), 'a light flow goes with its practices and rules, into .geml/exports/').toMatchObject({ kind: 'text', format: 'geml', name: 'flow-bugfix' })
  await dialog.press({ key: 'flow-#strict' })
  await dialog.press({ key: 'share-go' })
  expect(w.sent.filter((r) => r.op === 'export').at(-1), 'the strict workflow open here is one of them: its statechart and tools, as before').toMatchObject({ kind: 'workflow', format: 'geml' })
  await dialog.unmount()
})

test('a reply that ends asking: the band puts the question first with its answers on every surface, a press answers as the person, and the board opens on 此刻', async ($, on) => {
  world(on)
  const said = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  await start($, on)
  await $.prompt.submit({ text: '把版本改成 1.2.3', wait: false, origin: COMPOSER })
  const registered = await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '要强推覆盖 origin 上的 feat/x。推吗？', options: ['暂不', '推'], recommended: '推' })
  expect(String(registered.text ?? registered.result)).toMatch(/^Registered/)
  await $.turn.complete({ answer: '改好了，提交在本地。\n\n要强推覆盖 origin 上的 feat/x。推吗？', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const band = await $.ui.mount({ plugin: 'gemworks', surface, component: 'AbovePrompt', props: BAND })
    expect(shown((await band.drawn()) as unknown as Drawn).join(' '), surface).toMatch(/待决定：要强推覆盖 origin 上的 feat\/x。推吗？/)
    expect(await band.find({ type: 'Button', key: 'attention-0-推' }), surface).toBeDefined()
    await band.unmount()
  }
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'attention-0-推' })
  await band.unmount()
  expect(said.at(-1), 'the press said it as the person, with what it answers').toBe('要强推覆盖 origin 上的 feat/x。推吗？：推')
  // Answered: the question no longer leads.
  expect(await bandText($)).not.toMatch(/推吗/)
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q2', question: '新分支要不要开 PR？', options: ['要', '不要'] })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q3', question: '#32 关不关？', options: ['关', '不关'] })
  await $.turn.complete({ answer: '还要你定两件事：\n1. 新分支要不要开 PR？\n2. #32 关不关？', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Text', text: '此刻' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: '新分支要不要开 PR？' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: '#32 关不关？' })).toBeDefined()
  await pane.unmount()
  // Two to settle: the band asks the first with its own answers, then the second; the last answer says both.
  const two = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(shown((await two.drawn()) as unknown as Drawn).join(' ')).toMatch(/定 1\/2：新分支要不要开 PR/)
  await two.press({ key: 'attention-0-0-要' })
  expect(said.at(-1), 'one answer of two: kept, not said yet').toBe('要强推覆盖 origin 上的 feat/x。推吗？：推')
  expect(shown((await two.drawn()) as unknown as Drawn).join(' ')).toMatch(/定 2\/2：#32 关不关/)
  await two.press({ key: 'attention-1-0-关' })
  await two.unmount()
  expect(said.at(-1), 'the last answer says them all').toBe('新分支要不要开 PR？：要\n#32 关不关？：关')
  // A question the model did not register: a grey hint, nothing to press.
  await $.turn.complete({ answer: '做完了。\n\n要不要顺手把文档也改了？', durationMs: 5, isAborted: false, turnId: 't3', reason: 'answer' })
  const hint = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(shown((await hint.drawn()) as unknown as Drawn).join(' ')).toMatch(/可能待决定：要不要顺手把文档也改了？/)
  expect((await hint.findAll({ type: 'Button' })).map((b) => b.key).filter((k) => k.startsWith('attention-')), 'no answers to press').toEqual([])
  await hint.unmount()
})

test('a question too long for one row is drawn whole, however many rows it takes, its answers on a row of their own; the mark still opens the board', async ($, on) => {
  const w = world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  await start($, on)
  const question = '要不要把状态带的问题识别改成只认问句，陈述句不再挂成待决定，也不会出现同意和暂不两个按钮，看板上的此刻卡片同样只列问句？'
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question, options: ['要', '不要'] })
  await $.turn.complete({ answer: `改好了。\n\n${question}`, durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const band = await $.ui.mount({ plugin: 'gemworks', surface, component: 'AbovePrompt', props: { ...BAND, bodyColumns: 60 } })
    const drawn = shown((await band.drawn()) as unknown as Drawn).join('')
    expect(drawn.replace(/\s/g, ''), surface).toContain(`待决定：${question}`.replace(/\s/g, ''))
    expect(await band.find({ type: 'Button', key: 'attention-0-要' }), surface).toBeDefined()
    const opened = w.opened
    await band.press({ key: 'band-mark-open' })
    expect(w.opened, surface).toBe(opened + 1)
    await band.unmount()
  }
})

test('where the session runs: the sessions tab says, after 本会话, the machine, the checkout and the branch; with Remote Control in play it says so, and the band names the machine', async ($, on) => {
  world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('session.attach', ($, e) => ({ clientId: e.clientId }))
  on('session.detach', ($, e) => ({ clientId: e.clientId }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const head = async (): Promise<string> => {
    const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
    await pane.press({ key: 'tab-sessions' })
    const texts = shown((await pane.drawn()) as unknown as Drawn)
    const line = texts.find((x) => x.startsWith('运行于')) ?? ''
    expect(texts[texts.indexOf(line) - 1], 'right after the heading').toBe('本会话')
    await pane.unmount()
    return line
  }
  expect(await head()).toBe('运行于 build-box · app · feat/x')
  {
    const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
    await pane.press({ key: 'tab-items' })
    expect(shown((await pane.drawn()) as unknown as Drawn).some((x) => x.startsWith('运行于')), 'no longer above the tabs').toBe(false)
    await pane.unmount()
  }
  expect(await bandText($), 'at the machine: the band does not name it').not.toMatch(/@build-box/)
  await $.session.attach({ surface: 'mobile', clientId: 'phone-1' })
  expect(await head(), 'a phone attached').toBe('运行于 build-box · app · feat/x · 远程控制')
  expect(await bandText($)).toMatch(/@build-box/)
  await $.session.detach({ surface: 'mobile', clientId: 'phone-1', reason: 'detach' })
  expect(await head(), 'the phone left').toBe('运行于 build-box · app · feat/x')
  await $.prompt.submit({ text: '推', wait: false, origin: { kind: 'bridge' } })
  expect(await head(), 'a prompt over Remote Control').toBe('运行于 build-box · app · feat/x · 远程控制')
  await $.prompt.submit({ text: '同意', wait: false, origin: COMPOSER })
  expect(await head(), 'the next one typed at the machine').toBe('运行于 build-box · app · feat/x')
})

test('暂不 on a branch\'s 待推送 card holds it: said once, gone from the board and the band, listed under 已暂缓 until brought back, which says nothing; a branch no longer ahead lets its hold go', async ($, on) => {
  const w = world(on)
  const said = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  // Ahead by 96, its newest commit four days old; the repository is looked at again every two minutes.
  w.ahead = [{ branch: 'feat/held', ahead: 96, newestAt: new Date(clock.now() - 4 * 86_400_000).toISOString() }]
  await clock.advance(120_000)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await board()
  expect(await pane.find({ type: 'Text', text: /待推送：feat\/held · 96 个提交/ })).toBeDefined()
  await pane.press({ key: 'attention-1-暂不' })
  await pane.unmount()
  expect(said, 'the hold is said once, as the person').toEqual(['先不推送 feat/held，等我说再推。'])
  expect(w.toasts.at(-1)).toBe('已暂缓 feat/held，可在看板「已暂缓」里恢复')
  pane = await board()
  expect(await pane.find({ type: 'Text', text: /feat\/held/ }), 'the card is gone at once, no 进行中 line').toBeUndefined()
  expect(await pane.find({ type: 'Button', key: 'attention-1-暂不' })).toBeUndefined()
  await pane.press({ key: 'fold-held' })
  await pane.unmount()
  expect(await bandText($, 'desktop'), 'nor does the band name it').not.toMatch(/feat\/held/)
  pane = await board()
  expect(await pane.find({ type: 'Text', text: '96 个提交 · 4 天前' }), 'unfolded: its commits and age').toBeDefined()
  await pane.press({ key: 'restore-feat/held' })
  await pane.unmount()
  expect(said, 'bringing it back says nothing').toHaveLength(1)
  pane = await board()
  expect(await pane.find({ type: 'Text', text: /待推送：feat\/held · 96 个提交/ }), 'the card is back').toBeDefined()
  await pane.press({ key: 'attention-1-暂不' })
  await pane.unmount()
  expect(w.store.get(`dismissed:${ROOT}`)).toEqual(['unpushed:feat/held'])
  // Pushed elsewhere: the branch is no longer ahead, and the next look at the repository lets its hold go.
  w.ahead = []
  await $.turn.complete({ answer: '好。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  expect(w.store.get(`dismissed:${ROOT}`), 'asked again the next time it is ahead').toEqual([])
})

test('暂不 on a green pull request holds it: said once, gone from the board, its failing check still shown, listed under 已暂缓; let go once it is no longer open, never while gh cannot be asked', async ($, on) => {
  const w = world(on)
  const said = pressSends(on)
  const clock = await start($, on)
  w.prs = [{ number: 32, branch: 'feat/y', green: true, failing: [] }]
  await clock.advance(120_000)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await board()
  expect(await pane.find({ type: 'Text', text: /可合并：#32/ })).toBeDefined()
  await pane.press({ key: 'attention-1-暂不' })
  await pane.unmount()
  expect(said).toEqual(['先不合并 #32，等我说再合。'])
  expect(w.toasts.at(-1)).toBe('已暂缓 #32，可在看板「已暂缓」里恢复')
  pane = await board()
  expect(await pane.find({ type: 'Text', text: /可合并：#32/ }), 'the merge card is gone').toBeUndefined()
  await pane.unmount()
  // Gone red: the failing check is still news; the hold stays, and it does not come back once green again.
  w.prs = [{ number: 32, branch: 'feat/y', green: false, failing: ['scan'] }]
  await clock.advance(120_000)
  pane = await board()
  expect(await pane.find({ type: 'Text', text: /#32 的 scan 失败/ })).toBeDefined()
  await pane.unmount()
  expect(w.store.get(`dismissed:${ROOT}`)).toEqual(['green:32'])
  // gh cannot be asked: no pull request is listed, and none is let go for it.
  w.prs = []
  w.unread = ['prs']
  await clock.advance(120_000)
  expect(w.store.get(`dismissed:${ROOT}`), 'not let go on a list that was not read').toEqual(['green:32'])
  // Merged: no longer open, so the hold goes.
  w.unread = []
  await clock.advance(120_000)
  expect(w.store.get(`dismissed:${ROOT}`)).toEqual([])
})

test('a step pressed on the board says what became of it: sent at once and queued till it goes in, being done once it does, not offered again until that turn ends; 重载插件 puts the command in the box, never runs it', async ($, on) => {
  const w = world(on)
  w.prs = [{ number: 32, branch: 'feat/y', green: true, failing: [] }]
  const said = promptBox(on)
  const sent = pressSends(on)
  const ran: string[] = []
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('command.run', ($, e) => { ran.push(e.command); return {} })
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  const asked: string[] = []
  let reply = '取消'
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string }[])[0]!
    asked.push(q.question)
    return { result: { questions: e.questions, answers: { [q.question]: reply } }, text: reply }
  })
  const clock = await start($, on)
  await clock.advance(1)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b9', command: 'cp -r dist ~/.claude/local-marketplaces/geml-dev/gemworks/' })
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const board = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await board()
  expect(await pane.find({ type: 'Button', key: 'attention-0-合并' })).toBeDefined()
  // A merge cannot be taken back: the press asks first, and 取消 says nothing.
  await pane.press({ key: 'attention-0-合并' })
  expect(asked.at(-1)).toBe('合并 #32？此操作不可撤销。')
  expect(sent.includes('合并 #32'), 'cancelled: nothing said').toBe(false)
  reply = '合并'
  await pane.press({ key: 'attention-0-合并' })
  await pane.unmount()
  await clock.settle()
  expect(sent.at(-1), 'the press sent it in the person\'s words').toBe('合并 #32')
  expect(said, 'nothing put in the box').toEqual([])
  pane = await board()
  expect(await pane.find({ type: 'Text', text: '排队中 合并 #32' }), 'the card says it is on its way').toBeDefined()
  expect(await pane.find({ type: 'Button', key: 'attention-0-合并' }), 'and does not offer it again meanwhile').toBeUndefined()
  await pane.unmount()
  await enters($, sent.at(-1))
  await clock.settle()
  pane = await board()
  expect(await pane.find({ type: 'Text', text: '进行中 合并 #32' }), 'sent: being done').toBeDefined()
  await pane.unmount()
  await $.turn.complete({ answer: '合并好了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  pane = await board()
  expect(await pane.find({ type: 'Text', text: '进行中 合并 #32' }), 'its turn ended').toBeUndefined()
  await pane.press({ key: 'attention-0-重载插件' })
  await pane.unmount()
  expect([said.at(-1), ran], '重载插件 puts /reload-plugins in the box; the module runs nothing').toEqual(['/reload-plugins', []])
  expect(w.toasts.at(-1)).toBe('回车执行 /reload-plugins')
})

test('over a remote connection a reload is the machine\'s: the band names it, with no button', async ($, on) => {
  world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('session.attach', ($, e) => ({ clientId: e.clientId }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b9', command: 'cp -r dist ~/.claude/local-marketplaces/geml-dev/gemworks/' })
  await $.turn.complete({ answer: '同步好了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  const band = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  let b = await band()
  expect(await b.find({ type: 'Button', key: 'attention-0-重载插件' }), 'at the machine').toBeDefined()
  await b.unmount()
  await $.session.attach({ surface: 'mobile', clientId: 'phone-1' })
  b = await band()
  expect(await b.find({ type: 'Button', key: 'attention-0-重载插件' }), 'no button that cannot work').toBeUndefined()
  expect(shown((await b.drawn()) as unknown as Drawn).join(' ')).toMatch(/需在本机重载/)
  await b.unmount()
})

test('a tool call redraws neither the band nor the board: with both drawn, the reads it sets off are only its own, so a press is not lost to a redraw while the model works', async ($, on) => {
  world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }))
  let reads = 0
  on('state.get', ($, e, next) => { reads++; return next(e) })
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: 'go', wait: false, origin: COMPOSER })
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const calls = async (from: number): Promise<number> => {
    await clock.advance(1)
    reads = 0
    for (let i = from; i < from + 5; i++) await $.tool.call({ tool: 'Bash', tool_use_id: `c${i}`, command: 'ls' })
    await clock.advance(1)
    return reads
  }
  const alone = await calls(0)
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const drawn = await calls(5)
  await band.unmount()
  await pane.unmount()
  expect(drawn, 'the same reads as with nothing drawn: no redraw').toBe(alone)
})

test('the session tab keeps its history past a restart: the prompts go into the store under the session, and a load with none held reads them back', async ($, on) => {
  const w = world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await $.prompt.submit({ text: '先把会话的历史存住。', wait: false, origin: COMPOSER })
  await $.turn.complete({ answer: '存好了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const kept = w.store.get('prompts:sess-1234567890') as { text: string }[] | undefined
  expect(kept?.map((p) => p.text), 'kept under the session').toEqual(['先把会话的历史存住。'])
  expect(w.store.get('prompts:sessions')).toEqual(['sess-1234567890'])
})

test('a session resumed after the app restarted shows the prompts the store kept for it, on the session tab drawn as the prototype has it', async ($, on) => {
  const w = world(on)
  w.store.set('prompts:sess-1234567890', [
    { id: 'p1-a', at: '2026-10-16T09:00:00.000Z', text: '三天前的那句', uuid: 'row-a', tools: 3, refusals: 0, entered: [], signals: [], did: '做完了。' },
    { id: 'p2-b', at: '2026-10-19T09:00:00.000Z', text: '今天的这句', uuid: 'row-b', tools: 1, refusals: 0, entered: [], signals: [] },
  ])
  on('prompt.submit', ($, e) => ({ text: e.text }))
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await pane.find({ type: 'Button', key: 'open-prompt-p1-a' }), 'the older prompt is back').toBeDefined()
  expect(await pane.find({ type: 'Button', key: 'open-prompt-p2-b' })).toBeDefined()
  // A folded row on the desktop carries no press but its own: no split, delete or 跳转; twelve nodes and two buttons at most,
  // since the desktop goes blank and takes no press once a tab draws thousands.
  for (const key of ['split-p1-a', 'remove-p1-a', 'locate-p1-a', 'fold-prompt-p1-a']) expect(await pane.find({ type: 'Button', key }), key).toBeUndefined()
  const drawn = (await pane.drawn()) as unknown as Drawn
  const row = findKey(drawn, 'prompt-p1-a')
  expect(row).toBeDefined()
  // Each button's label is drawn as a Text one size down (budget.ts stepDown): three elements more than its buttons alone.
  expect([nodesOf(row!), buttonsOf(row!)], 'a folded row: nodes, buttons (its time, words and what it did the buttons, no box laid over them)').toEqual([12, 3])
  // The row's time, words and what it did each press it; the triangle is drawn beside them.
  expect(spanOf(drawn, 'open-prompt-p1-a'), 'no box laid over the row').toBeUndefined()
  expect(['at-prompt-p1-a', 'open-prompt-p1-a', 'open-2-prompt-p1-a'].every((k) => findKey(row!, k) !== undefined), 'its time, its words and what it did are buttons').toBe(true)
  expect(hasSvg(row!, 'fold'), 'the triangle drawn in the row').toBe(true)
  expect(findKey(drawn, 'sep-prompt-p1-a'), 'no rule between rows').toBeUndefined()
  // Unfolded: the card of what can be done to the turn comes under it, then the prompt and the answer.
  await pane.press({ key: 'open-prompt-p1-a' })
  await pane.unmount()
  const unfolded = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect((await unfolded.findAll({ type: 'Button' })).filter((b) => ['split-p1-a', 'remove-p1-a'].includes(String(b.key))).map((b) => b.key), 'the card').toEqual(['split-p1-a', 'remove-p1-a'])
  expect(hasSvg(findKey((await unfolded.drawn()) as unknown as Drawn, 'prompt-p1-a')!, 'unfold'), 'the triangle turns').toBe(true)
  await unfolded.unmount()
  const again = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(JSON.stringify(await again.drawn()), 'the press unfolds the turn: its answer, which no record holds here').toContain('没有记下回答')
  await again.unmount()
})

const LOGS = `${ROOT}/.geml/sessions`
const OWN_LOG = `${LOGS}/claude-code-sess-1234567890.geml`
const events = (text: string | undefined) => (text ?? '').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Record<string, unknown>)

test('the project record: a prompt opens a turn in this session\'s log, the model notes its decisions, the answer closes it; the directory keeps itself out of git', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '按项目组织会话', wait: false, origin: COMPOSER })
  expect(w.files.get(`${LOGS}/.gitignore`)).toBe('*\n')
  const noted = await $.tool.call({ tool: 'mcp__gemworks__note', tool_use_id: 'n1', decisions: ['每会话一个文件', ' '], theirs: [{ text: '会话按项目组织', said: '按项目组织' }, { text: '编出来的决定', said: '他没说过的话' }] })
  expect(String(noted.text ?? noted.result)).toMatch(/^Recorded 3 decisions; the project's other sessions will see them\. 1 recorded as yours, not the person's/)
  await $.turn.complete({ answer: '好了，按项目记。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  // Whose each is: the person's only where their words are in a prompt they gave in this session.
  expect(events(w.files.get(OWN_LOG)).map((x) => [x.t, x.turn ?? null, x.text ?? x.host, x.by ?? null])).toEqual([
    ['session', null, 'claude-code', null], ['prompt', 1, '按项目组织会话', null],
    ['decision', 1, '每会话一个文件', 'model'], ['decision', 1, '会话按项目组织', 'person'], ['decision', 1, '编出来的决定', 'model'],
    ['answer', 1, '好了，按项目记。', null],
  ])
})

test('a session resumed after the store let its prompts go (it keeps ten sessions\' only) gets them back from its record', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  const others = Array.from({ length: 10 }, (_, i) => `other-${i}`)
  w.store.set('prompts:sessions', others)
  for (const o of others) w.store.set(`prompts:${o}`, [{ id: 'p1', at: '2026-11-30T04:00:00.000Z', text: `${o} 的话`, tools: 0, refusals: 0, entered: [], signals: [] }])
  w.files.set(OWN_LOG, [
    '=== data {#events format=jsonl}',
    JSON.stringify({ t: 'session', id: 'sess-1234567890', host: 'claude-code', at: '2026-11-20T01:00:00.000Z' }),
    JSON.stringify({ t: 'prompt', turn: 1, at: '2026-11-20T01:00:00.000Z', text: '六天前的那句' }),
    JSON.stringify({ t: 'answer', turn: 1, at: '2026-11-20T01:05:00.000Z', text: '改好了。' }),
    JSON.stringify({ t: 'prompt', turn: 2, at: '2026-11-20T02:00:00.000Z', text: '另一个会话的报告', kind: 'peer' }),
    '===', '',
  ].join('\n'))
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await clock.settle()
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const back = `l1-${Date.parse('2026-11-20T01:00:00.000Z').toString(36)}`
  expect(await pane.find({ type: 'Button', key: `open-prompt-${back}` }), 'the prompt is back on the tab').toBeDefined()
  expect(JSON.stringify(await pane.drawn()), 'with what its turn did').toContain('改好了。')
  expect(JSON.stringify(await pane.drawn()), 'another session\'s report is not the person\'s').not.toContain('另一个会话的报告')
  await pane.unmount()
  await clock.advance(1)
  expect((w.store.get('prompts:sess-1234567890') as { text: string }[] | undefined)?.map((p) => p.text), 'kept in the store again').toEqual(['六天前的那句'])
  const order = w.store.get('prompts:sessions') as string[]
  expect(order.length, 'ten sessions kept').toBe(10)
  expect(order[order.length - 1]).toBe('sess-1234567890')
  expect(w.store.get('prompts:other-0'), 'the oldest let go').toBeUndefined()
})

/** The same flow with who judges each step, as the shipped flows say it (a test world has no plugin files to inherit from). */
const BUGFIX_JUDGED = '=== meta\ntitle = "bugfix"\nprofile = "geml-statechart/v1"\n===\n\n=== diagram {#flow format=geml-statechart caption="bugfix"}\n{"initial":"reproduce","states":{"reproduce":{"title":"复现","description":"版本已确认","judge":"model"},"fix":{"title":"修","description":"一个猜测一版","judge":"model"},"confirm":{"title":"你确认","description":"你按过说对","judge":"you"},"done":{"title":"完成","final":true}},"transitions":[{"from":"reproduce","to":"fix"},{"from":"fix","to":"confirm"},{"from":"confirm","to":"done"},{"from":"confirm","to":"reproduce","guard":"你说没好"}]}\n===\n'
const BUGFIX = '=== meta\ntitle = "bugfix"\nprofile = "geml-statechart/v1"\n===\n\n=== diagram {#flow format=geml-statechart caption="bugfix"}\n{"initial":"reproduce","states":{"reproduce":{"title":"复现","description":"版本已确认"},"fix":{"title":"修","description":"一个猜测一版"},"confirm":{"title":"你确认","description":"你按过说对"},"done":{"title":"完成","final":true}},"transitions":[{"from":"reproduce","to":"fix"},{"from":"fix","to":"confirm"},{"from":"confirm","to":"done"},{"from":"confirm","to":"reproduce","guard":"你说没好"}]}\n===\n'

test('a turn that changed things and reported no work item goes back once, at its stop, to report it; the stop after ends it; a turn that reported, or changed nothing, ends', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('tool.call', { tool: 'Write' }, () => ({ result: { type: 'create' }, text: 'written' }))
  // Beneath the plugin, the engine's own Stop: nothing to say.
  on('classic.Stop', () => ({}))
  const clock = await start($, on)
  await clock.advance(1)
  const stop = async (active = false): Promise<string | undefined> => (await $.classic.Stop({ stop_hook_active: active })).block
  await $.prompt.submit({ text: '这是什么？', wait: false, origin: COMPOSER })
  expect(await stop(), 'nothing changed: the turn ends').toBeUndefined()
  await $.prompt.submit({ text: '修一下', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'Write', tool_use_id: 'w1', file_path: `${ROOT}/a.ts`, content: 'x' })
  expect(await stop(), 'a file written, no work item reported').toMatch(/^Gemworks: this turn changed things but reported no work item\./)
  expect(await stop(true), 'the stop after ends it').toBeUndefined()
  expect(await stop(), 'asked once already').toBeUndefined()
  await $.prompt.submit({ text: '再修一下', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'Write', tool_use_id: 'w2', file_path: `${ROOT}/b.ts`, content: 'y' })
  const said = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'k1', items: [{ title: '修', flow: 'bugfix', state: 'fix' }] })
  expect(String(said.text ?? said.result)).toMatch(/^Recorded /)
  expect(await stop(), 'reported: the turn ends').toBeUndefined()
})

test('the questions the person has not answered stand on the work items tab: one about a work item under it, the rest in 待你决定; a press answers as the band does', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX)
  const said = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '修导出', wait: false, origin: COMPOSER })
  const reported = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'k1', items: [{ title: '导出跳过不留', flow: 'bugfix', state: 'confirm' }] })
  const id = (String(reported.text ?? reported.result).match(/#(\w+)/) ?? [])[1] as string
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '修好了吗？', options: ['好了', '没好'], item: id })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q2', question: '装 geml 插件吗？', options: ['装', '先不装'] })
  await $.turn.complete({ answer: '改好了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'the loose one at the top').toMatch(/待你决定.*装 geml 插件吗？.*导出跳过不留/)
  expect(words, 'the item\'s own under it').toMatch(/导出跳过不留.*修好了吗？/)
  await pane.press({ key: 'ask-0-0' })
  await clock.settle()
  expect(said.at(-1), 'the band\'s own words').toBe('修好了吗？：好了')
  await pane.unmount()
})

test('the coach: the model reports the steps met with the work tool; the work items tab draws them as cells with the person\'s presses, the flow tab is its manual, the band names it', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  // The project's own bugfix flow, beside its sessions, before the one the plugin ships.
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  const contexts: (readonly string[] | undefined)[] = []
  const said = promptBox(on)
  const sent: string[] = []
  on('prompt.submit', ($, e) => { contexts.push(e.context); if ((e.origin as { kind: string }).kind === 'plugin') sent.push(e.text); return { text: e.text } })
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  expect((contexts.at(-1) ?? []).some((x) => x.includes('`work` tool') && x.includes('bugfix bugfix: reproduce 复现 (model) → fix 修 (model) → confirm 你确认 (you)')), 'told once, with the flows and who judges each step').toBe(true)
  const bad = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w0', items: [{ title: 'x', flow: 'bugfix', met: ['nowhere'] }] })
  expect(String(bad.text ?? bad.result)).toMatch(/^Nothing recorded: item 1: bugfix has no step "nowhere"/)
  const theirs = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: 'x', flow: 'bugfix', met: ['复现', '修', '你确认'] }] })
  expect(String(theirs.text ?? theirs.result), 'the person\'s step needs their words').toMatch(/你确认 is the person's to meet/)
  const ok = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w2', items: [{ title: '导出跳过不留', flow: 'bugfix', met: ['复现', '修'], needs: '你按一次跳过', goal: '跳过不留文件' }] })
  expect(String(ok.text ?? ok.result), 'steps named by their titles').toMatch(/^Recorded #\w+ «导出跳过不留» \(bugfix: confirm\)\./)
  await $.turn.complete({ answer: '改好了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const item = events(w.files.get(OWN_LOG)).find((x) => x.t === 'item')
  expect(item).toMatchObject({ turn: 1, flow: 'bugfix', title: '导出跳过不留', state: 'confirm', needs: '你按一次跳过', goal: '跳过不留文件', status: 'open' })
  expect((item!['met'] as { step: string }[]).map((x) => x.step)).toEqual(['reproduce', 'fix'])
  const id = String(item!['id'])
  // The next prompt carries it by its id, with the steps met.
  await $.prompt.submit({ text: '再看下', wait: false, origin: COMPOSER })
  expect((contexts.at(-1) ?? []).find((x) => x.startsWith('[gemworks] work items on the way'))).toBe(`[gemworks] work items on the way: #${id} «导出跳过不留» (bugfix: met reproduce, fix; at confirm 你确认, needs 你按一次跳过)`)
  // Its step is the person's: the band says so, with the step's two words.
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const line = shown((await band.drawn()) as unknown as Drawn).join(' ')
  await band.unmount()
  expect(line).toMatch(/待你处理 · bugfix 导出跳过不留 · 你按一次跳过/)
  expect(line).toMatch(/\[好了\] \[没好\] \[暂缓\]/)
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  const words = async (): Promise<string> => shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(await words(), 'its row: flow, name (a press that unfolds it), its steps as cells').toMatch(/待你处理 1 bugfix \[导出跳过不留\] .*✓复现 ✓修 ●你确认 ○完成/)
  expect(await words(), 'what it needs, and its two words').toMatch(/还需：你按一次跳过 \[好了\] \[没好\]/)
  await pane.press({ key: `work-go-${id}` })
  await pane.unmount()
  pane = await mount()
  expect(await words(), 'the manual: where it came from').toMatch(/来自「导出跳过不留」· 停在「你确认」/)
  expect(await words(), 'its presses in the menu under ⋯; how many went through it; the work on its way, with its two words').toMatch(/bugfix \[⋯\] 共 1 项 · 完成 0 \[导出跳过不留\] .*●你确认 ○完成 还需：你按一次跳过 \[好了\] \[没好\]/)
  expect(await words(), 'each step, its requirement, who judges it; the one it stands at says so').toMatch(/你确认 · 你按过说对 你 ← 导出跳过不留 在此步/)
  await pane.unmount()
  // Where the surface draws no pictures, the step it stands at is marked.
  const term = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(shown((await term.drawn()) as unknown as Drawn).join(' ')).toMatch(/▸你确认/)
  await term.unmount()
  // 生成简报 under the unfolded row: the bridge writes the brief beside the record, the prompt box names it.
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  pane = await mount()
  await pane.press({ key: `work-open-${id}` })
  await pane.unmount()
  pane = await mount()
  const writes = w.writes.length
  await pane.press({ key: `work-brief-${id}` })
  await clock.settle()
  await pane.unmount()
  expect(w.sent.filter((r) => r.op === 'brief').map((r) => [r['id'], r['geml']]), 'asked of the bridge, for the record the session writes to').toEqual([[id, `${ROOT}/.geml`]])
  expect(w.writes.slice(writes).some((p) => p.includes('/briefs/')), 'the module writes no brief itself').toBe(false)
  expect(w.files.get(`${ROOT}/.geml/briefs/${id}.geml`) ?? '', 'what the module put together').toContain('导出跳过不留')
  expect(said.at(-1)).toBe(`照这份简报做：@"${ROOT}/.geml/briefs/${id}.geml"\n`)
  // Its 好了 meets the step: the item is done, and the press is said so the turn hears it.
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  pane = await mount()
  await pane.press({ key: `work-yes-${id}` })
  await clock.settle()
  await pane.unmount()
  const last = events(w.files.get(OWN_LOG)).filter((x) => x.t === 'item').at(-1)
  expect(last).toMatchObject({ id, status: 'done', state: 'done' })
  expect(sent.at(-1)).toBe('导出跳过不留 · 你确认：好了')
})

const DOCS_CRITIQUED = '=== meta\ntitle = "docs"\nprofile = "geml-statechart/v1"\n===\n\n=== diagram {#flow format=geml-statechart caption="docs"}\n{"initial":"write","states":{"write":{"title":"写","description":"写完","judge":"model"},"tryout":{"title":"照着做一遍","description":"走得通","judge":"model"},"critique":{"title":"评论","description":"挑过","judge":"fact","background":true},"confirm":{"title":"你确认","description":"你读过说行","judge":"you"},"done":{"title":"完成","final":true}},"transitions":[{"from":"write","to":"tryout"},{"from":"tryout","to":"critique"},{"from":"critique","to":"confirm"},{"from":"confirm","to":"done"}]}\n===\n'

test('the critique triaged on the board: folded to one line under its item, unfolded by severity with the columns lined up, 确定 gives every word — an item made of what is taken or left for later, the critique step met', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/docs.geml`, DOCS_CRITIQUED)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '写 README', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: 'README', flow: 'docs', met: ['写', '照着做一遍'] }] })
  const id = String(events(w.files.get(OWN_LOG)).find((x) => x.t === 'item')!['id'])
  const back = await $.tool.call({ tool: 'mcp__gemworks__findings', tool_use_id: 'f1', item: id, findings: [
    { severity: 'must', title: '叫法和验收单不一致', why: '验收单印的是品味之争', lenses: ['事实与上手路径'] },
    { severity: 'taste', title: '「宿主」有翻译腔，读着别扭，这一句还特别长特别长特别长', why: '直译', lenses: ['文风遣词'] },
  ] })
  expect(String(back.text ?? back.result)).toMatch(/^Recorded 2 findings/)
  await clock.settle()
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(shown((await band.drawn()) as unknown as Drawn).join(' '), 'the band says how many wait').toMatch(/评论：2 条待处理/)
  await band.unmount()
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  const words = async (): Promise<string> => shown((await pane.drawn()) as unknown as Drawn).join(' ')
  // Listed whole by default: every severity unfolded, 确定 with the words chosen.
  expect(await words()).toMatch(/评论提出 2 条 必须改 1 品味之争 1 \[收起 ▴\] ▾ 必须改 · 1 .*叫法和验收单不一致 事实与上手路径 采纳 不采纳 以后.*▾ 品味之争 · 1 .*翻译腔.* \[确定：采纳 1 · 以后 1\]/)
  // Folded by the person: one line, no finding listed; unfolded again, as it was.
  await pane.press({ key: `triage-${id}-open` })
  await clock.settle()
  await pane.unmount()
  pane = await mount()
  expect(await words()).toMatch(/评论提出 2 条 必须改 1 品味之争 1 \[逐条查看 ▾\] \[全部采用推荐\]/)
  expect(await words()).not.toMatch(/叫法和验收单不一致/)
  await pane.press({ key: `triage-${id}-open` })
  await clock.settle()
  await pane.unmount()
  pane = await mount()
  // Every finding's lenses in a column of one width, and its three words in cells of one width: they line up.
  const widths: number[][] = []
  const walk = (el: Drawn | string, inRow: number[] | null): void => {
    if (typeof el === 'string') return
    const key = String(keyOf(el) ?? '')
    const row = /^triage-.*-f\d+$/.test(key) ? [] : inRow
    if (row !== null && row !== inRow) widths.push(row)
    if (row !== null && typeof el.props?.width === 'number') row.push(el.props.width as number)
    for (const c of el.children ?? []) walk(c, row)
  }
  walk((await pane.drawn()) as unknown as Drawn, null)
  expect(widths.length).toBe(2)
  expect(widths[0]).toEqual(widths[1])
  expect(widths[0]!.length, 'the lenses, then each of the four').toBe(5)
  // The block stands apart: a line above and below it, an amber bar down its left edge; the items above it apart too.
  const find = (el: Drawn | string, key: string): Drawn | undefined => {
    if (typeof el === 'string') return undefined
    if (keyOf(el) === key) return el
    for (const c of el.children ?? []) { const f = find(c, key); if (f !== undefined) return f }
    return undefined
  }
  const drawn = (await pane.drawn()) as unknown as Drawn
  expect(find(drawn, `triage-${id}`)?.props).toMatchObject({ marginTop: 1, marginBottom: 1 })
  expect(find(drawn, `triage-${id}-bar`), 'the bar where the surface draws pictures').toBeDefined()
  expect(find(drawn, `work-${id}`)?.props).toMatchObject({ marginTop: 'xs' })
  // The title whole, however long: a press opens its why under it.
  expect(await words()).toMatch(/「宿主」有翻译腔，读着别扭，这一句还特别长特别长特别长/)
  await pane.press({ key: `triage-${id}-f1-detail` })
  await clock.settle()
  await pane.unmount()
  pane = await mount()
  expect(await words()).toMatch(/叫法和验收单不一致 为什么：验收单印的是品味之争/)
  // The terminal draws it too: the whole title, the why under it, the three words.
  const term = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(shown((await term.drawn()) as unknown as Drawn).join(' ')).toMatch(/叫法和验收单不一致 为什么：验收单印的是品味之争 事实与上手路径 采纳 不采纳 以后/)
  await term.unmount()
  await pane.press({ key: `triage-${id}-f1-decline` })
  await clock.settle()
  await pane.unmount()
  pane = await mount()
  expect(await words()).toMatch(/\[确定：不采纳 1 · 以后 1\]/)
  await pane.press({ key: `triage-${id}-confirm` })
  await clock.settle()
  await pane.unmount()
  const log = events(w.files.get(OWN_LOG))
  const triage = log.find((x) => x.t === 'triage')
  expect(triage!['picks']).toEqual([{ finding: 'f1', verdict: 'decline' }, { finding: 'f2', verdict: 'later', child: expect.any(String) }])
  const child = log.find((x) => x.t === 'item' && x['parent'] === id)
  expect(child).toMatchObject({ status: 'held', finding: 'f2', flow: 'docs' })
  const parent = log.filter((x) => x.t === 'item' && x['id'] === id).at(-1)
  expect((parent!['met'] as { step: string }[]).map((m) => m.step), 'every finding has the person\'s word: the critique is met').toContain('critique')
  // Nothing waits: the line is gone.
  pane = await mount()
  expect(await words()).not.toMatch(/评论挑出/)
  await pane.unmount()
})

const LENSES = [1, 2, 3].map((n) => ({ id: `docs-l${n}`, flow: 'docs', name: `视角${n}`, checks: '挑刺', sees: 'work', layer: 'bundled' }))
const USAGE = (input: number) => ({ input_tokens: input, output_tokens: 2000, cache_read_input_tokens: 50_000, cache_creation_input_tokens: 3000, model: 'claude-haiku-5-5' })

test('the critique sized and paid for: the brief sets how many lenses a size runs and tags each subagent; a tagged run\'s cost goes into the log; past the day\'s limit no critique starts and the band says so', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.lenses = LENSES
  w.files.set(`${ROOT}/.geml/coach/docs.geml`, DOCS_CRITIQUED)
  let context: readonly string[] = []
  on('prompt.submit', ($, e) => { context = e.context ?? []; return { text: e.text } })
  on('turn.complete', ($, e) => ({ text: e.answer }))
  let spawned = 0
  on('agent.spawn', () => ({ model: 'claude-haiku-5-5', agentId: `agent-${++spawned}` }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '写 README', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: 'README', flow: 'docs', met: ['写', '照着做一遍'] }] })
  const id = String(events(w.files.get(OWN_LOG)).find((x) => x.t === 'item')!['id'])
  await $.prompt.submit({ text: '接着', wait: false, origin: COMPOSER })
  await clock.settle()
  const brief = context.join(' ')
  expect(brief).toContain(`its description starting \`critique #${id}\``)
  expect(brief).toContain('runs lens 1 only')
  // A lens's run: its cost, weighed (cache reads a tenth), into the log when it ends; another subagent's is no critique's.
  const lens = await $.agent.spawn({ prompt: '挑刺', description: `critique #${id} 视角1` })
  const other = await $.agent.spawn({ prompt: '查一下', description: 'look around' })
  await $.turn.complete({ answer: '两条', durationMs: 5, isAborted: false, turnId: 'a1', reason: 'answer', agentId: lens.agentId, usage: USAGE(1000) })
  await $.turn.complete({ answer: '查到了', durationMs: 5, isAborted: false, turnId: 'a2', reason: 'answer', agentId: other.agentId, usage: USAGE(1000) })
  await clock.settle()
  const spends = events(w.files.get(OWN_LOG)).filter((x) => x.t === 'spend')
  expect(spends).toEqual([expect.objectContaining({ item: id, agent: lens.agentId, tokens: 11_000 })])
  // Handed back measured small: one lens ran, as small asks; nothing said of it.
  const back = await $.tool.call({ tool: 'mcp__gemworks__findings', tool_use_id: 'f1', item: id, size: 'small', findings: [] })
  expect(String(back.text ?? back.result)).toMatch(/^Recorded: the lenses found nothing that holds/)
  expect(String(back.text ?? back.result)).not.toMatch(/lenses; \d+ ran|No subagent/)
  expect(events(w.files.get(OWN_LOG)).find((x) => x.t === 'findings')).toMatchObject({ item: id, size: 'small' })
  // A run that spends the day's limit: the next item's critique waits for a later day, and the band says so.
  const big = await $.agent.spawn({ prompt: '挑刺', description: `critique #${id} 视角2` })
  await $.turn.complete({ answer: '', durationMs: 5, isAborted: false, turnId: 'a3', reason: 'answer', agentId: big.agentId, usage: USAGE(1_000_000) })
  await clock.settle()
  await clock.advance(1000)
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w2', items: [{ title: 'CHANGELOG', flow: 'docs', met: ['写', '照着做一遍'] }] })
  await $.prompt.submit({ text: '再接着', wait: false, origin: COMPOSER })
  await clock.settle()
  expect(context.join(' ')).not.toMatch(/has reached its critique step/)
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(shown((await band.drawn()) as unknown as Drawn).join(' ')).toMatch(/评论：今天评论额度用完了/)
  await band.unmount()
  // The tools tab says what the critiques cost today against the limit.
  await $.command.run({ command: 'gemworks', args: 'board tools', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' ')).toMatch(/评论花费.*今天 102 \/ 100 万 token 今天的评论额度用完了，明天继续/)
  await pane.unmount()
})

test('the background critique switched off: an item reaching its critique step is recorded as not critiqued, and no lens is run', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.lenses = LENSES
  w.store.set('settings', { critique: { enabled: false } })
  w.files.set(`${ROOT}/.geml/coach/docs.geml`, DOCS_CRITIQUED)
  let context: readonly string[] = []
  on('prompt.submit', ($, e) => { context = e.context ?? []; return { text: e.text } })
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '写 README', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: 'README', flow: 'docs', met: ['写', '照着做一遍'] }] })
  const id = String(events(w.files.get(OWN_LOG)).find((x) => x.t === 'item')!['id'])
  await $.prompt.submit({ text: '接着', wait: false, origin: COMPOSER })
  await clock.settle()
  expect(context.join(' ')).not.toMatch(/has reached its critique step/)
  expect(events(w.files.get(OWN_LOG)).filter((x) => x.t === 'item' && x['id'] === id).at(-1)).toMatchObject({ unreviewed: true })
  // Closed by the person: nothing owed for the critique not run.
  const done = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w2', items: [{ id, title: 'README', flow: 'docs', met: ['写', '照着做一遍', '你确认'], status: 'done' }] })
  expect(String(done.text ?? done.result)).not.toMatch(/closed with gaps/)
})

test('开始执行 pressed while a turn runs is sent once: the band says 排队中 through that turn\'s end; entered, 进行中 through the turn it opened, and the button again only after that turn', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  const said = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  // Reported while the turn runs: what comes next is for after this turn, and is offered already.
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: '导出跳过不留', flow: 'bugfix', met: ['复现'], next: '改导出那一处' }] })
  await clock.advance(1)
  const button = async (): Promise<boolean> => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
    const found = (await band.find({ type: 'Button', key: 'band-go-on' })) !== undefined
    await band.unmount()
    return found
  }
  expect(await bandText($, 'desktop'), 'what comes next').toMatch(/下一步：改导出那一处/)
  expect(await button()).toBe(true)
  // The turn is still running when the person presses.
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'band-go-on' })
  await clock.settle()
  await band.unmount()
  expect(said.filter((x) => x === '改导出那一处'), 'sent once').toHaveLength(1)
  expect(await bandText($, 'desktop'), 'on its way behind the turn under way').toMatch(/排队中 改导出那一处/)
  expect(await button(), 'not offered a second time').toBe(false)
  await $.turn.complete({ answer: '找到了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  expect(await bandText($, 'desktop'), 'a turn that ends is not its own: still on its way').toMatch(/排队中 改导出那一处/)
  await enters($, said.at(-1))
  await clock.advance(1)
  expect(await bandText($, 'desktop'), 'its own turn under way').toMatch(/进行中 改导出那一处/)
  expect(await button()).toBe(false)
  await $.turn.complete({ answer: '改好了。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  await clock.advance(1)
  expect(await button(), 'its turn ended with the item as it was: offered again').toBe(true)
})

test('while the person\'s own turn is on the work item, the band and its row say 我在做 and offer no 开始执行; reporting it, or the turn ending, offers it again', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: '导出跳过不留', flow: 'bugfix', met: ['复现'], next: '改导出那一处' }] })
  await $.turn.complete({ answer: '找到了。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const id = String(events(w.files.get(OWN_LOG)).find((x) => x.t === 'item')!['id'])
  const button = async (): Promise<boolean> => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
    const found = (await band.find({ type: 'Button', key: 'band-go-on' })) !== undefined
    await band.unmount()
    return found
  }
  expect(await button()).toBe(true)
  // The person types: their turn takes the item up.
  await $.prompt.submit({ text: '修吧', wait: false, origin: COMPOSER })
  await clock.advance(1)
  expect(await bandText($, 'desktop')).toMatch(/进行中：改导出那一处/)
  expect(await button(), 'not offered while it is being done').toBe(false)
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  const row = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  await pane.unmount()
  expect(row, 'its row says so').toMatch(/进行中：改导出那一处/)
  expect(row, 'and offers only 暂缓').not.toMatch(/开始执行/)
  // The turn reports it with what comes after: that is offered.
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w2', items: [{ id, title: '导出跳过不留', flow: 'bugfix', met: ['复现'], next: '再跑一遍导出' }] })
  await clock.advance(1)
  expect(await bandText($, 'desktop')).toMatch(/下一步：再跑一遍导出/)
  expect(await button()).toBe(true)
  await $.turn.complete({ answer: '改好了。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  await clock.advance(1)
  // A turn of the person's that does not report it: offered again once it ends.
  await $.prompt.submit({ text: '先看下别的', wait: false, origin: COMPOSER })
  await clock.advance(1)
  expect(await button()).toBe(false)
  await $.turn.complete({ answer: '看过了。', durationMs: 5, isAborted: false, turnId: 't3', reason: 'answer' })
  await clock.advance(1)
  expect(await button(), 'the turn ended').toBe(true)
})

test('a page the Artifact tool published is an artifact of the work item, named by its title; the model records a link of its own with the artifact tool', async ($, on) => {
  const w = world(on)
  const said = 'Published C:/s/page.html at https://claude.ai/artifact/AbC123 (Version 2, version id 1792086025-315b) Icon: "layout".'
  on('tool.call', { tool: 'Artifact' }, () => ({ result: said, text: said }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.tool.call({ tool: 'Artifact', tool_use_id: 'a1', file_path: 'C:/s/page.html', title: '界面示意' })
  await $.tool.call({ tool: 'Artifact', tool_use_id: 'a2', action: 'read', url: 'https://claude.ai/artifact/AbC123' })
  await clock.advance(1)
  expect(w.sent.filter((r) => r.op === 'artifact').map((r) => [r.kind, r.where, r.version, r.name, r.page])).toEqual([['link', 'https://claude.ai/artifact/AbC123', '2', '界面示意', 'C:/s/page.html']])
  const recorded = await $.tool.call({ tool: 'mcp__gemworks__artifact', tool_use_id: 'p1', kind: 'link', where: 'https://docs.example.com/d/1', name: '方案' })
  expect(String(recorded.text ?? recorded.result)).toMatch(/^Recorded the link/)
  const refused = await $.tool.call({ tool: 'mcp__gemworks__artifact', tool_use_id: 'p2', kind: 'video', where: 'x' })
  expect(String(refused.text ?? refused.result)).toMatch(/^Nothing recorded/)
  expect(w.sent.filter((r) => r.op === 'artifact').length).toBe(2)
})

test('a page or a picture written outside the project is an artifact at the turn\'s end; a script there is not', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Write' }, () => ({ result: { type: 'create' }, text: 'written' }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.tool.call({ tool: 'Write', tool_use_id: 'w1', file_path: '/tmp/scratch/icon-a.svg', content: '<svg/>' })
  await $.tool.call({ tool: 'Write', tool_use_id: 'w2', file_path: '/tmp/scratch/tool.mjs', content: 'export {}' })
  await $.tool.call({ tool: 'Write', tool_use_id: 'w3', file_path: '/tmp/scratch/icon-a.svg', content: '<svg></svg>' })
  await clock.advance(1)
  await $.turn.complete({ answer: '画了一版图标。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  expect(w.sent.filter((r) => r.op === 'artifacts').map((r) => r.elsewhere ?? null)).toEqual([['/tmp/scratch/icon-a.svg']])
  await $.turn.complete({ answer: '没再写。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  await clock.advance(1)
  expect(w.sent.filter((r) => r.op === 'artifacts').map((r) => r.elsewhere ?? null), 'each turn its own').toEqual([['/tmp/scratch/icon-a.svg'], null])
})

test("the first start with a shared record reads the host's transcripts into it, one by one; the session's own turns go before its log and onto its tab, marked; the band says the outcome once; done once", async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.transcripts = [{ file: '/t/own.jsonl', id: 'sess-1234567890', size: 10 }, { file: '/t/old.jsonl', id: 'old', size: 20 }, { file: '/t/bad.jsonl', id: 'bad', size: 5 }]
  w.backfills.set('/t/own.jsonl', { id: 'sess-1234567890', turns: 1, files: 0, links: 0, transcript: { id: 'sess-1234567890', started: '2026-10-20T01:00:00Z', last: '2026-10-20T01:00:12Z', turns: [{ uuid: 'u1', at: '2026-10-20T01:00:00Z', text: '产物不是产品，叫artifacts', kind: 'person', answer: '改好了：products 改名 artifacts。\n细节。', answerAt: '2026-10-20T01:00:12Z', files: [], links: [], uploads: [] }] } })
  w.backfills.set('/t/old.jsonl', { id: 'old', turns: 1, files: 1, links: 0 })
  w.backfills.set('/t/bad.jsonl', 'cannot read bad.jsonl')
  // The old session's log, as the bridge wrote it.
  w.files.set(`${LOGS}/claude-code-old.jsonl`, [
    { t: 'session', id: 'old', host: 'claude-code', at: '2026-10-19T08:12:00Z', branch: 'main', backfilled: true, scheduled: 'weekly-geml-docs-review' },
    { t: 'prompt', turn: 1, at: '2026-10-19T08:12:00Z', text: '<scheduled-task name="weekly-geml-docs-review">审文档</scheduled-task>', uuid: 'x1', backfilled: true, kind: 'scheduled' },
    { t: 'answer', turn: 1, at: '2026-10-19T08:20:00Z', text: '审完了。没问题。' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n')
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await clock.advance(10_000)
  expect(w.sent.filter((r) => r.op === 'backfill-one').map((r) => [r.file, r.own ?? false])).toEqual([['/t/own.jsonl', true], ['/t/old.jsonl', false], ['/t/bad.jsonl', false]])
  expect(await bandText($)).toMatch(/初始化完毕。欢迎使用。（1 个会话读不了）/)
  expect(w.store.get(`init:${LOGS}`)).toBe(true)
  const ownLog = w.files.get(`${LOGS}/claude-code-sess-1234567890.geml`) ?? ''
  expect(ownLog).toContain('"uuid":"u1"')
  expect(ownLog).toContain('"backfilled":true')
  expect(ownLog).toContain('改好了：products 改名 artifacts。')
  // The next prompt takes the outcome down; it is recorded after the backfilled turn, which keeps its place.
  await $.prompt.submit({ text: '继续', wait: false, origin: COMPOSER })
  expect(await bandText($)).not.toMatch(/初始化/)
  const after = w.files.get(`${LOGS}/claude-code-sess-1234567890.geml`) ?? ''
  expect(after.indexOf('产物不是产品')).toBeLessThan(after.indexOf('"text":"继续"'))
  // Done once: another start reads nothing again.
  const before = w.sent.filter((r) => r.op === 'backfill-list').length
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  expect(w.sent.filter((r) => r.op === 'backfill-list').length).toBe(before)
})

test('with no workflow, the light flows alone as a project starts, the first start reads the transcripts into the record just the same', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.transcripts = [{ file: '/t/old.jsonl', id: 'old', size: 20 }]
  w.backfills.set('/t/old.jsonl', { id: 'old', turns: 1, files: 0, links: 0 })
  const clock = await start($, on)
  await clock.advance(10_000)
  expect(w.sent.filter((r) => r.op === 'backfill-one').map((r) => r.file)).toEqual(['/t/old.jsonl'])
  expect(await bandText($)).toMatch(/初始化完毕。欢迎使用。/)
  expect(w.store.get(`init:${LOGS}`)).toBe(true)
})

test('a start the bridge did not answer tries again by itself: the band says so meanwhile, and the stage appears once the bridge answers', async ($, on) => {
  const w = world(on)
  w.bridge = false
  const clock = await start($, on)
  const silent = await bandText($)
  expect(silent).toMatch(/启动中…/)
  expect(silent).toMatch(/桥接未应答，重试中/)
  const asked = w.sent.filter((r) => r.op === 'status').length
  w.bridge = true
  await clock.advance(5_000)
  expect(w.sent.filter((r) => r.op === 'status').length, 'tried again by itself').toBeGreaterThan(asked)
  const up = await bandText($)
  expect(up).not.toMatch(/启动中/)
  expect(up).not.toMatch(/桥接未应答/)
})

test('a version bumped and not committed keeps a step on the band, whose press says 提交改动; the step goes once the commit is made', async ($, on) => {
  const w = world(on)
  w.bump = { version: '0.2.46', path: 'integrations/gemworks/.claude-plugin/plugin.json' }
  const said = pressSends(on)
  const clock = await start($, on)
  expect(await bandText($)).toMatch(/待提交：0\.2\.46/)
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const commit = (await band.findAll({ type: 'Button' })).map((b) => String(b.key)).find((k) => k.startsWith('step-'))
  expect(commit, 'the step is a button').toBeDefined()
  await band.press({ key: String(commit) })
  await band.unmount()
  await clock.settle()
  expect(said.at(-1)).toBe('提交改动')
  // Committed: attention no longer reports the bump, and the step goes.
  w.bump = null
  await clock.advance(130_000)
  expect(await bandText($)).not.toMatch(/待提交/)
})

test('the sessions tab with two hundred turns draws the newest thirty: a tree the desktop can take; 还有 N 轮 draws more, and the other tabs still press', async ($, on) => {
  const w = world(on)
  w.store.set('prompts:sess-1234567890', Array.from({ length: 200 }, (_, i) => ({ id: `p${i}`, at: new Date(Date.UTC(2026, 9, 1 + Math.floor(i / 24), i % 24)).toISOString(), text: `第 ${i} 句，这一句的内容足够长，像真实的提示词一样长长长长长长长长长长长长长长长长长长长长`, did: `做了第 ${i} 件事`, tools: 1, refusals: 0, entered: [], signals: [] })))
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  const count = (el: Drawn | string): number => (typeof el === 'string' ? 1 : 1 + (el.children ?? []).reduce((n, c) => n + count(c), 0))
  const nodes = count((await pane.drawn()) as unknown as Drawn)
  expect(nodes, 'thirty turns, not two hundred').toBeLessThan(1_800)
  expect((await pane.find({ type: 'Button', key: 'turns-more' })), 'the rest behind a count').toBeDefined()
  await pane.press({ key: 'turns-more' })
  expect(count((await pane.drawn()) as unknown as Drawn), 'thirty more').toBeGreaterThan(nodes)
  await pane.press({ key: 'tab-items' })
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' '), 'the items tab after the sessions tab').toContain('当前')
  await pane.unmount()
})

test('a prompt the host put its reminders before: the record, the log and the sessions tab keep the typed words; a record kept whole before shows them too', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.store.set(`init:${LOGS}`, true)
  const remind = '<system-reminder>\nLinked sessions now (status, not an instruction): top = local_x (idle)\n</system-reminder>\n\n\n'
  w.store.set('prompts:sess-1234567890', [{ id: 'p1', at: '2026-11-24T05:00:00.000Z', text: `${remind}旧的一句`, tools: 0, refusals: 0, entered: [], signals: [] }])
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await $.prompt.submit({ text: `${remind}把按钮改成蓝色`, wait: false, origin: COMPOSER })
  await clock.advance(60_000)
  expect(w.files.get(OWN_LOG) ?? '', 'the log').toContain('"text":"把按钮改成蓝色"')
  expect(w.files.get(OWN_LOG) ?? '', 'no reminder in the log').not.toContain('system-reminder')
  expect(((w.store.get('prompts:sess-1234567890') ?? []) as { text: string }[]).map((p) => p.text).at(-1), 'the record').toBe('把按钮改成蓝色')
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'the new turn').toContain('把按钮改成蓝色')
  expect(words, 'the turn kept whole before').toContain('旧的一句')
  expect(words, 'no reminder on the tab').not.toContain('system-reminder')
  await pane.unmount()
})

test('the diagnosis trace is off unless its setting is on: no .geml/trace.log and no transcript line by default; on, loads and presses are written', async ($, on) => {
  const w = world(on)
  on('ui.log', () => ({ value: undefined }))
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-flow' })
  await pane.unmount()
  expect(w.files.has(`${ROOT}/.geml/trace.log`), 'off by default: nothing written').toBe(false)
  w.store.set('settings', { trace: { enabled: true } })
  w.manifest = '0.2.53'
  await $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })
  const pane2 = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane2.press({ key: 'tab-items' })
  await pane2.unmount()
  const log = w.files.get(`${ROOT}/.geml/trace.log`) ?? ''
  expect(log).toContain('loaded ')
  expect(log).toContain('press tab items')
})

test("an answer pressed on the band for a registered question is sent at once as the person's prompt and recorded with it, as the person's decision and words; a note of status is left out and the model told", async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.store.set(`init:${LOGS}`, true)
  const said = promptBox(on)
  const sent = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await $.prompt.submit({ text: '改好了吗', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '要推到 origin 吗？', options: ['暂不', '推'], recommended: '推' })
  await $.turn.complete({ answer: '改好了。\n\n要推到 origin 吗？', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  const push = (await band.findAll({ type: 'Button' })).map((b) => String(b.key)).find((k) => k.startsWith('attention-') && k.endsWith('推'))
  expect(push, 'the answer is a button').toBeDefined()
  await band.press({ key: String(push) })
  await band.unmount()
  await clock.settle()
  // Sent by the press itself: nothing waits in the box for an Enter; recorded as it enters.
  expect(said, 'nothing put in the box').toHaveLength(0)
  expect(sent.at(-1)).toBe('要推到 origin 吗？：推')
  await enters($, sent.at(-1))
  await clock.settle()
  const log = w.files.get(OWN_LOG) ?? ''
  expect(log, 'the pressed words are the person\'s prompt, a turn of their own').toContain('"t":"prompt","turn":2,')
  expect(log.match(/"t":"prompt","turn":2,/g), 'recorded once').toHaveLength(1)
  expect(log, 'a press is the person\'s own decision, under its turn').toContain('"t":"decision","turn":2,')
  expect(log).toContain('"text":"要推到 origin 吗？：推","by":"person","pressed":true')
  // The note tool: a status line is left out, the choice kept; a choice in the pressed words is the person's.
  const noted = await $.tool.call({ tool: 'mcp__gemworks__note', tool_use_id: 'n1', decisions: ['feat/gemworks is pushed to origin at 2784db74.', '看板按钮总是打开工作项：用户定的'], theirs: [{ text: '推到 origin', said: '推' }] })
  const text = String(noted.text ?? noted.result)
  expect(text).toMatch(/^Recorded 2 decisions/)
  expect(text).toMatch(/1 left out as status/)
  expect(text).not.toMatch(/recorded as yours/)
  expect(w.files.get(OWN_LOG) ?? '').not.toContain('pushed to origin at 2784db74')
})

test("turns removed or split away with the split-session skill leave the sessions tab and this session's log; split ones go into the new session's log; a prompt from the last two minutes stays", async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.store.set(`init:${LOGS}`, true)
  on('tool.call', { tool: 'Bash' }, ($, e) => {
    const command = String((e as { command?: string }).command)
    const stdout = command.includes('--turns 2') ? '{\n  "created": { "cliId": "new-1", "title": "x" }\n}\n' : 'backing up…\n{\n  "turns": [{ "n": 1 }],\n  "removed": true\n}\n'
    return { result: { stdout, stderr: '', interrupted: false }, text: stdout }
  })
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  for (const [text, uuid] of [['产物不是产品', 'u1'], ['提交改动', 'u2'], ['推', 'u3']] as const) {
    await $.prompt.submit({ text, wait: false, origin: COMPOSER })
    await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text }] }, door: 'prompt', origin: COMPOSER, uuid })
    await $.turn.complete({ answer: `${text}：做了。`, durationMs: 5, isAborted: false, turnId: `t-${uuid}`, reason: 'answer' })
    await clock.advance(60_000)
  }
  await clock.advance(3 * 60_000)
  expect(w.files.get(OWN_LOG) ?? '').toContain('"text":"产物不是产品"')
  // The transcript now holds only the second and third rows: the first turn was removed.
  w.turnIds = ['u2', 'u3']
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'node /p/skills/split-session/split-session.mjs remove --turns 1' })
  await clock.advance(2_000)
  const log1 = w.files.get(OWN_LOG) ?? ''
  expect(log1).not.toContain('产物不是产品')
  expect(log1).toContain('"text":"提交改动"')
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words).toContain('提交改动')
  expect(words, 'the removed turn left the tab').not.toContain('产物不是产品')
  await pane.unmount()
  // Split: the second turn goes to a new session (the last turn stays).
  w.turnIds = ['u3']
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b2', command: 'node /p/skills/split-session/split-session.mjs split --turns 2 --title "x"' })
  await clock.advance(2_000)
  const log2 = w.files.get(OWN_LOG) ?? ''
  expect(log2).not.toContain('提交改动')
  expect(log2).toContain('"text":"推"')
  const moved = w.files.get(`${LOGS}/claude-code-new-1.geml`) ?? ''
  expect(moved).toContain('"id":"new-1"')
  expect(moved).toContain('"turn":1,"at":')
  expect(moved).toContain('"text":"提交改动"')
  expect(moved).toContain('提交改动：做了。')
  // A prompt the transcript lacks but which is only seconds old stays: its row may not be written yet.
  await $.prompt.submit({ text: '最新', wait: false, origin: COMPOSER })
  await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text: '最新' }] }, door: 'prompt', origin: COMPOSER, uuid: 'u4' })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b3', command: 'node /p/skills/split-session/split-session.mjs remove --turns 9' })
  await clock.advance(2_000)
  expect(w.files.get(OWN_LOG) ?? '').toContain('"text":"最新"')
  // Two reads that disagree (the file was changing): nothing moves.
  w.turnIdsQueue = [[], ['u3']]
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b5', command: 'node /p/skills/split-session/split-session.mjs remove --turns 9' })
  await clock.advance(2_000)
  expect(w.files.get(OWN_LOG) ?? '', 'a changing transcript is no fact').toContain('"text":"推"')
  // A dry run changes nothing.
  w.turnIds = []
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b4', command: 'node /p/skills/split-session/split-session.mjs remove --turns 3 --dry-run' })
  await clock.advance(2_000)
  expect(w.files.get(OWN_LOG) ?? '').toContain('"text":"推"')
})

test('the other sessions\' decisions come beside the person\'s prompt, once each; this session\'s own never', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => { contexts.push(e.context); return { text: e.text } })
  const clock = await start($, on)
  await clock.advance(1)
  const at = new Date(clock.now()).toISOString()
  w.files.set(`${LOGS}/codex-cx1.jsonl`, [
    { t: 'session', id: 'cx1', host: 'codex', at, branch: 'feat/y' },
    { t: 'prompt', turn: 1, at, text: 'runtime 的 PR 先合，CI 后补' },
    { t: 'decision', turn: 1, at, text: '合并前先跑三平台 CI' },
    { t: 'decision', turn: 1, at, text: 'runtime 的 PR 先合', by: 'person', said: '先合' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n')
  await clock.advance(1000)
  await $.prompt.submit({ text: '接着做会话页', wait: false, origin: COMPOSER })
  const first = (contexts.at(-1) ?? []).join('\n')
  // The person's own first, with their words; an earlier note that names no author is a model's, passed on as reference.
  expect(first).toMatch(/\[gemworks\] 本项目其他会话里用户定的：\n- runtime 的 PR 先合（用户说「先合」· Codex · feat\/y，\d\d:\d\d）/)
  expect(first).toMatch(/\[gemworks\] 本项目其他会话的模型记下的，用户没说过，只作参考：\n- 合并前先跑三平台 CI（Codex · feat\/y，\d\d:\d\d）/)
  await $.tool.call({ tool: 'mcp__gemworks__note', tool_use_id: 'n1', decisions: ['我自己的决定'] })
  await clock.advance(1000)
  await $.prompt.submit({ text: '再来一句', wait: false, origin: COMPOSER })
  expect((contexts.at(-1) ?? []).join('\n'), 'heard once; its own never').not.toContain('[gemworks] 本项目其他会话')
})

test('the session tab across the project: the decisions, a file two sessions changed in the error colour, another session unfolding; a decision pressed goes into the prompt box', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  const filled: string[] = []
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('prompt.fill', ($, e) => { filled.push(e.text); return { isFilled: true, box: { text: e.text, cursor: e.text.length } } })
  on('tool.call', { tool: 'Edit' }, () => ({ result: { filePath: `${ROOT}/hooks/register.tsx` }, text: 'edited' }))
  const clock = await start($, on)
  await clock.advance(1)
  const at = new Date(clock.now()).toISOString()
  w.files.set(`${LOGS}/codex-cx1.jsonl`, [
    { t: 'session', id: 'cx1', host: 'codex', at, branch: 'feat/y' },
    { t: 'prompt', turn: 1, at, text: 'runtime 的 PR 能合吗' },
    { t: 'decision', turn: 1, at, text: '合并前先跑三平台 CI' },
    { t: 'file', turn: 1, at, path: 'hooks/register.tsx', branch: 'feat/y' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n')
  await $.prompt.submit({ text: '改状态带', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'Edit', tool_use_id: 'e1', file_path: `${ROOT}/hooks/register.tsx`, old_string: 'a', new_string: 'b' })
  await clock.advance(1)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  await clock.advance(60_000)
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  for (const heading of ['本会话', '其他会话']) expect(await pane.find({ type: 'Text', text: heading }), heading).toBeDefined()
  expect(await pane.find({ type: 'Button', key: 'export-cx1' }), 'the other session exports from its heading').toBeDefined()
  await pane.press({ key: 'go-session-cx1' })
  await pane.unmount()
  const again = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await again.find({ type: 'Button', key: 'open-other-cx1-1' }), 'the other session unfolds to its turns').toBeDefined()
  // The decisions are the sessions tab's, after the sessions.
  await again.unmount()
  const journal = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(await journal.find({ type: 'Text', text: '决定' }), 'the decisions on the sessions tab').toBeDefined()
  const decision = (await journal.findAll({ type: 'Button' })).find((b) => String(b.key).startsWith('go-decision-cx1-'))
  expect(decision).toBeDefined()
  await journal.press({ key: String(decision!.key) })
  await journal.unmount()
  expect(filled.at(-1)).toBe('参照 Codex · feat/y：合并前先跑三平台 CI\n')
})

test('on the desktop, where the conversation cannot be scrolled, a press on the row unfolds the turn: its whole prompt and the answer its log holds', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '把会话页改成整行可点', wait: false, origin: COMPOSER })
  await $.turn.complete({ answer: '**改好了**，整行都能点。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const board = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await board()
  const pick = (await pane.findAll({ type: 'Button' })).find((b) => String(b.key).startsWith('open-prompt-'))
  expect(pick).toBeDefined()
  const id = String(pick!.key).slice('open-prompt-'.length)
  expect(await pane.find({ type: 'Button', key: `locate-${id}` }), 'no 跳转 where nothing scrolls').toBeUndefined()
  await pane.press({ key: `open-2-prompt-${id}` }).catch(async () => pane.press({ key: `open-prompt-${id}` }))
  await pane.unmount()
  pane = await board()
  expect(JSON.stringify(await pane.drawn()), 'the answer, from the log').toContain('**改好了**，整行都能点。')
  // The same press folds it again.
  await pane.press({ key: `open-prompt-${id}` })
  await pane.unmount()
  pane = await board()
  expect(JSON.stringify(await pane.drawn()), 'folded').not.toContain('**改好了**，整行都能点。')
  await pane.unmount()
})

test('a session\'s first prompt is in its log though the slower facts have not come; a background task\'s notification is no prompt', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  on('prompt.submit', ($, e) => ({ text: e.text }))
  await start($, on)
  await $.prompt.submit({ text: '给我看下 sessions 下的内容', wait: false, origin: COMPOSER })
  await $.prompt.submit({ text: '<task-notification>后台任务完成</task-notification>', wait: false, origin: { kind: 'task-notification' } })
  expect(events(w.files.get(OWN_LOG)).filter((x) => x.t === 'prompt').map((x) => x.text)).toEqual(['给我看下 sessions 下的内容'])
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(JSON.stringify(await pane.drawn()), 'the session tab lists no notification').not.toContain('task-notification')
  await pane.unmount()
})

test("the band's 看板 opens the board on the work items tab whichever tab it was left on (the user's 10-15 decision)", async ($, on) => {
  world(on)
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'board' })
  await band.unmount()
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' '), 'the work items, not the sessions tab').toContain('当前')
  await pane.unmount()
})

test('the sessions tab stays within the desktop\'s press budget: twelve folded turns cost thirteen nodes and three buttons each, nothing more between them', async ($, on) => {
  const w = world(on)
  const prompts = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, at: new Date(Date.UTC(2026, 9, 20, 9, i)).toISOString(), text: `第 ${i} 句提示词，长度适中，用来量一行的节点数。`, uuid: `row-${i}`, tools: 2, refusals: 0, entered: [], signals: [], did: '做完了一半。' }))
  w.store.set('prompts:sess-1234567890', prompts)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const tree = (await pane.drawn()) as unknown as Drawn
  const rows = prompts.map((p) => findKey(tree, `prompt-${p.id}`)!)
  expect(rows.every((r) => r !== undefined)).toBe(true)
  // Ten nodes, and a Text for each of the three buttons' labels, drawn one size down (budget.ts stepDown).
  expect(rows.map((r) => [nodesOf(r), buttonsOf(r)]).every(([n, b]) => n <= 13 && b <= 3), 'each folded row within thirteen nodes and three buttons').toBe(true)
  // The rows and the day heading, and nothing drawn between the rows: the whole tab stays a few hundred nodes. The
  // header's and the tab bar's nine icons take two nodes each beyond their picture (a blank box in its place, a box
  // that floats it): a picture in the flow walked the desktop's pane back up.
  expect(nodesOf(tree), 'the tab').toBeLessThanOrEqual(12 * 10 + 120 + 9 * 2)
  expect(buttonsOf(tree), 'its buttons').toBeLessThanOrEqual(12 * 3 + 16)
  await pane.unmount()
})

test('an artifact\'s menu opens the file on the machine: a press runs its opener (a file: link opens nothing on a remote surface); a copy that is gone says so and runs nothing; 在文件夹里显示 shows the file in its own folder; from the phone the toast says it opened on the machine', async ($, on) => {
  const w = world(on)
  const at = '2026-10-12T09:00:00Z'
  w.artifacts = { item: 'feat/x', written: [], commits: [], made: { links: [], files: [{ kind: 'file', name: '.geml/exports/s.geml', open: '/r/.geml/exports/s.geml', versions: [{ version: '2', at, size: 20480, copy: '/h/.geml/artifacts/aa.geml' }, { version: '1', at, size: 20000 }] }], images: [], docs: [], code: { commits: 0, files: 0 }, folder: '/h/.geml/artifacts' } }
  w.files.set('/r/.geml/exports/s.geml', 'x')
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  await pane.press({ key: 'go-artifact-file:.geml/exports/s.geml' })
  expect(await pane.find({ type: 'Button', key: 'open-file:.geml/exports/s.geml' }), 'the menu offers a press, not a file: link').toBeDefined()
  await pane.press({ key: 'open-file:.geml/exports/s.geml' })
  await clock.settle()
  expect(w.launched, 'the machine opens it (the bridge reported linux)').toEqual([['xdg-open', '/r/.geml/exports/s.geml']])
  const quiet = w.toasts.length
  expect(w.toasts.filter((x) => x.includes('s.geml')), 'at the machine nothing is said: the window that opens says it').toEqual([])
  await pane.press({ key: 'copy-file:.geml/exports/s.geml-2' })
  await clock.settle()
  expect(w.launched, 'nothing run for a copy that is gone').toHaveLength(1)
  expect(w.toasts.at(-1)).toBe('找不到：aa.geml')
  await pane.press({ key: 'folder-file:.geml/exports/s.geml' })
  await clock.settle()
  expect(w.launched.at(-1), 'its own folder, not the copies').toEqual(['xdg-open', '/r/.geml/exports'])
  expect(w.toasts.length, 'nor for the folder: only 找不到 was said since').toBe(quiet + 1)
  await pane.unmount()
  const phone = await $.ui.mount({ plugin: 'gemworks', surface: 'mobile', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 60 } })
  await phone.press({ key: 'open-file:.geml/exports/s.geml' })
  await clock.settle()
  expect(w.toasts.at(-1), 'pressed on the phone: it opened on the machine').toBe('已在本机打开：s.geml')
  await phone.unmount()
})

test('on Windows a picture among the artifacts opens in the default browser, asked of the registry once; Markdown in its own app; both through cmd\'s start, nothing said', async ($, on) => {
  const w = world(on)
  w.platform = 'win32'
  const at = '2026-10-12T09:00:00Z'
  const file = (name: string) => ({ kind: 'file', name, open: `/r/${name}`, versions: [{ version: '1', at, size: 2048 }] })
  w.artifacts = { item: 'feat/x', written: [], commits: [], made: { links: [], files: [file('shot one.png'), file('notes.md')], images: [], docs: [], code: { commits: 0, files: 0 }, folder: '/h/.geml/artifacts' } }
  w.files.set('/r/shot one.png', 'png')
  w.files.set('/r/notes.md', 'md')
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  const toasts = w.toasts.length
  for (const name of ['shot one.png', 'notes.md', 'shot one.png']) {
    await pane.press({ key: `go-artifact-file:${name}` })
    await pane.press({ key: `open-file:${name}` })
    await clock.settle()
  }
  expect(w.launched).toEqual([
    ['cmd.exe', '"" "C:\\Chrome\\chrome.exe" "file:///r/shot%20one.png"'],
    ['cmd.exe', '"" "\\r\\notes.md"'],
    ['cmd.exe', '"" "C:\\Chrome\\chrome.exe" "file:///r/shot%20one.png"'],
  ])
  expect(w.regAsked, 'the ProgId and its command, once').toBe(2)
  expect(w.toasts.length, 'nothing said at the machine').toBe(toasts)
  await pane.unmount()
})

test('整理 on the sessions tab: a press on a row picks it, 连同之后的 picks the later ones, the picked turns split into one new session by their record ids after a yes; 完成 leaves and unpicks', async ($, on) => {
  const w = world(on)
  const prompted = pressSends(on)
  const asked: string[] = []
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; options: { label: string }[] }[])[0]!
    asked.push(q.question)
    return { result: { questions: e.questions, answers: { [q.question]: q.options[0]!.label } }, text: q.options[0]!.label }
  })
  mock.session(on)
  await start($, on)
  for (const [text, uuid] of [['把测试补上。', 'row-aaaa'], ['顺手部署一下。', 'row-bbbb'], ['界面呢？', 'row-cccc']] as const) {
    await $.prompt.submit({ text, wait: false, origin: COMPOSER })
    await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text }] }, door: 'prompt', origin: COMPOSER, uuid })
  }
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  const rows = (await pane.findAll({ type: 'Button' })).filter((b) => String(b.key).startsWith('open-prompt-'))
  const oldest = String(rows.at(-1)!.key)
  await pane.press({ key: 'tidy-on' })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: '选要整理的轮次' })).toBeDefined()
  await pane.press({ key: oldest })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: '已选 1 轮' }), 'a press on the row picked it').toBeDefined()
  // The box takes the press too: off, then on again.
  const box = `pick-${oldest.slice('open-'.length)}`
  await pane.press({ key: box })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: '选要整理的轮次' }), 'a press on the box unpicked it').toBeDefined()
  await pane.press({ key: box })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: '已选 1 轮' }), 'and picked it again').toBeDefined()
  await pane.press({ key: 'pick-after' })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: '已选 2 轮' }), 'the later turn that ended is picked too, not the one running').toBeDefined()
  await pane.press({ key: 'split-picked' })
  expect(asked.at(-1)).toBe('把选中的 2 轮拆到一个新会话？会先备份；重启应用后生效。')
  expect(prompted).toHaveLength(1)
  expect(prompted[0]).toContain('split --uuids row-aaaa,row-bbbb')
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Button', key: 'split-picked' }), 'handed over: nothing picked any more').toBeUndefined()
  await pane.press({ key: 'tidy-off' })
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Button', key: 'tidy-on' }), '完成: 整理 is back on the heading').toBeDefined()
  await pane.unmount()
  expect(w.toasts.at(-1)).toBe('已交给模型，结果看对话')
})

test('questions stay on the band until settled: a typed prompt settles what the judgement reads, the rest come back after the next reply\'s own; one asked again is asked once; lines pasted back answer what they name', async ($, on) => {
  world(on)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  // The small model reads the typed prompt as settling the first open question; later, none.
  let verdict = '{"settled": [1]}'
  on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }))
  const clock = await start($, on)
  const ask = (id: string, question: string) => $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: id, question, options: ['好', '不好'] })
  const bandSays = async (): Promise<string> => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
    const text = shown((await band.drawn()) as unknown as Drawn).join(' ')
    await band.unmount()
    return text
  }
  await $.prompt.submit({ text: '出方案', wait: false, origin: COMPOSER })
  await ask('q1', '放在哪？')
  await ask('q2', '怎么改？')
  await ask('q3', '复制吗？')
  await $.turn.complete({ answer: '三件事要你定。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  expect(await bandSays()).toMatch(/定 1\/3：放在哪？/)
  await $.prompt.submit({ text: '会话页 决定 前面', wait: false, origin: COMPOSER })
  await clock.settle()
  await ask('q3b', '复制吗？')
  await ask('q4', '加不加？')
  await $.turn.complete({ answer: '记下了。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  const after = await bandSays()
  expect(after, 'the settled one is gone; the reply\'s own come first, the one asked again once, then the one left').toMatch(/定 1\/3：复制吗？/)
  verdict = '{"settled": []}'
  await $.prompt.submit({ text: '怎么改？：好\n复制吗？：不好', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.turn.complete({ answer: '好。', durationMs: 5, isAborted: false, turnId: 't3', reason: 'answer' })
  expect(await bandSays(), 'the pasted lines answered theirs: one left').toMatch(/待决定：加不加？/)
})

test('a session the app starts from another (a rewind) carries it on: the prompts the transcript still holds, and the board when it was up; a new session carries nothing', async ($, on) => {
  const w = world(on)
  const old = 'old-session-0262'
  const prompt = (id: string, text: string) => ({ id, at: '2026-10-30T04:00:00.000Z', text, tools: 0, refusals: 0, entered: [], signals: [] })
  w.store.set('prompts:sessions', [old])
  w.store.set(`prompts:${old}`, [prompt('p1', '写三个开头'), prompt('p2', 'C，A稍差，B最差'), prompt('p3', '回退前的最后一句')])
  w.store.set(`board:${old}`, true)
  // The rewound transcript holds the person's words up to where they went back to, not the last one.
  on('session.messages', () => ({ value: [
    { role: 'user' as const, text: '写三个开头', toolUses: [] },
    { role: 'assistant' as const, text: '三个开头在这。', toolUses: [] },
    { role: 'user' as const, text: 'C，A稍差，B最差\n<system-reminder>…</system-reminder>', toolUses: [] },
  ] }))
  const clock = await start($, on)
  await clock.settle()
  expect(w.store.get('continues:sess-1234567890'), 'it knows the session it carries on').toEqual([old])
  expect((w.store.get('prompts:sess-1234567890') as { text: string }[]).map((p) => p.text), 'the prompts up to where the transcript leaves off').toEqual(['写三个开头', 'C，A稍差，B最差'])
  expect(w.opened, 'the board that was up is up again').toBe(1)
})

test('a session whose transcript holds nothing a kept session said starts on its own: no prompts carried, no board opened', async ($, on) => {
  const w = world(on)
  w.store.set('prompts:sessions', ['other-session'])
  w.store.set('prompts:other-session', [{ id: 'p1', at: '2026-10-30T04:00:00.000Z', text: '别的事', tools: 0, refusals: 0, entered: [], signals: [] }])
  w.store.set('board:other-session', true)
  on('session.messages', () => ({ value: [{ role: 'user' as const, text: '新的一件事', toolUses: [] }] }))
  const clock = await start($, on)
  await clock.settle()
  expect(w.store.get('continues:sess-1234567890')).toBeUndefined()
  expect(w.opened).toBe(0)
})

test('every open question is judged against a typed prompt: the one it settles leaves wherever it stands, newest or oldest; the rest stay', async ($, on) => {
  world(on)
  let verdict = '{"settled": []}'
  on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }))
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  const bandSays = async (): Promise<string> => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
    const text = shown((await band.drawn()) as unknown as Drawn).join(' ')
    await band.unmount()
    return text
  }
  await $.prompt.submit({ text: '写三个开头', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '三个开头哪个好？', options: ['A', 'B', 'C'] })
  await $.turn.complete({ answer: '三个开头在这。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  // A message about something else: the judgement settles none, the question stays.
  await $.prompt.submit({ text: '你都没拆过我认可的文章', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q2', question: '初稿哪几句不对？', options: ['我点出来', '整体不对'] })
  await $.turn.complete({ answer: '拆完了，初稿在这。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  expect(await bandSays(), 'the turn\'s own first, the one still open after it').toMatch(/定 1\/2：初稿哪几句不对？/)
  // The prompt answers the newest: it leaves, the older one stays.
  verdict = '{"settled": [1]}'
  await $.prompt.submit({ text: '总体认可，时机不成熟', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.turn.complete({ answer: '推迟一个月。', durationMs: 5, isAborted: false, turnId: 't3', reason: 'answer' })
  const later = await bandSays()
  expect(later, 'the newest answered is gone').not.toMatch(/初稿哪几句不对/)
  expect(later, 'the older one, not answered, still asked').toMatch(/待决定：三个开头哪个好？/)
  await $.prompt.submit({ text: '早就定了 C', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.turn.complete({ answer: '好。', durationMs: 5, isAborted: false, turnId: 't4', reason: 'answer' })
  expect(await bandSays(), 'settled: nothing left to ask').not.toMatch(/三个开头哪个好/)
})

test('the journal tab shows the project\'s memory after its events: a filter picks a type, a memory opens to its card; its summary is edited in place and it is deleted after a yes', async ($, on) => {
  const w = world(on)
  const asked: string[] = []
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; options: { label: string }[] }[])[0]!
    asked.push(q.question)
    return { result: { questions: e.questions, answers: { [q.question]: q.options[0]!.label } }, text: q.options[0]!.label }
  })
  const clock = await start($, on)
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  await pane.press({ key: 'tab-sessions' })
  await clock.settle()
  await pane.unmount()
  pane = await mount()
  expect(await pane.find({ type: 'Text', text: '记忆' }), 'the heading').toBeDefined()
  await pane.press({ key: 'memory-filter-feedback' })
  await pane.unmount()
  pane = await mount()
  await pane.press({ key: 'go-memory-a.md' })
  await pane.unmount()
  pane = await mount()
  await pane.press({ key: 'memory-hook-a.md' })
  await pane.unmount()
  pane = await mount()
  await pane.input({ key: 'memory-edit-a.md', text: '改过的第一条' })
  await clock.settle()
  expect(w.sent.filter((r) => r.op === 'memory-set').map((r) => [r.file, r.hook])).toEqual([['a.md', '改过的第一条']])
  expect(w.toasts.at(-1)).toBe('已改：甲。下一个会话起生效')
  await pane.unmount()
  pane = await mount()
  await pane.press({ key: 'memory-delete-a.md' })
  await clock.settle()
  expect(asked.at(-1)).toBe('删除「甲」？会先放进回收站；下一个会话起不再读它。')
  expect(w.sent.filter((r) => r.op === 'memory-delete').map((r) => r.file)).toEqual(['a.md'])
  expect(w.toasts.at(-1)).toBe('已删除：甲。下一个会话起生效')
  await pane.unmount()
})

test('a typed prompt about something else leaves the question shown on the band; one that answers it in its own words settles it', async ($, on) => {
  world(on)
  let verdict = '{"settled": []}'
  on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }))
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  const bandSays = async (): Promise<string> => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
    const text = shown((await band.drawn()) as unknown as Drawn).join(' ')
    await band.unmount()
    return text
  }
  await $.prompt.submit({ text: '出方案', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '轻流程能跳步吗？', options: ['能', '不能'] })
  await $.turn.complete({ answer: '要你定。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  expect(await bandSays()).toMatch(/待决定：轻流程能跳步吗？/)
  await $.prompt.submit({ text: '？你不会断句么？', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.turn.complete({ answer: '下次分行写。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  expect(await bandSays(), 'a message about something else: still asked').toMatch(/待决定：轻流程能跳步吗？/)
  verdict = '{"settled": [1]}'
  await $.prompt.submit({ text: '轻的可以，严格的别跳', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.turn.complete({ answer: '记下了。', durationMs: 5, isAborted: false, turnId: 't3', reason: 'answer' })
  expect(await bandSays(), 'answered in its own words: settled').not.toMatch(/轻流程能跳步吗/)
})

test('a question answered while a turn runs is not asked again when that turn, which has not seen the answer, registers it once more', async ($, on) => {
  world(on)
  const said = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('model.complete', () => ({ value: { isAnswered: true as const, text: '{"settled": [1]}', usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }))
  const clock = await start($, on)
  const bandSays = async (): Promise<string> => {
    const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
    const text = shown((await band.drawn()) as unknown as Drawn).join(' ')
    await band.unmount()
    return text
  }
  await $.prompt.submit({ text: '出方案', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '记忆区按这版做吗？', options: ['按这版做', '还要改'] })
  await $.turn.complete({ answer: '样稿在这。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  // The person answers on the band; the turn running meanwhile, not having seen it, registers the same question again.
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'attention-0-按这版做' })
  await band.unmount()
  expect(said.at(-1)).toBe('记忆区按这版做吗？：按这版做')
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q2', question: '记忆区按这版做吗？', options: ['按这版做', '还要改'] })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q3', question: '标题改成文件名吗？', options: ['改', '不改'] })
  await $.turn.complete({ answer: '已提交。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  const after = await bandSays()
  expect(after, 'the answered one is not asked again').not.toMatch(/记忆区按这版做吗/)
  expect(after, 'the new one is').toMatch(/待决定：标题改成文件名吗？/)
  // Once a reply has come, a question asked again is asked again.
  await $.prompt.submit({ text: '改', wait: false, origin: COMPOSER })
  await clock.settle()
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q4', question: '记忆区按这版做吗？', options: ['按这版做', '还要改'] })
  await $.turn.complete({ answer: '再确认一次。', durationMs: 5, isAborted: false, turnId: 't3', reason: 'answer' })
  expect(await bandSays()).toMatch(/待决定：记忆区按这版做吗？/)
})

test('a question answered on the board while a turn runs leaves the board at once, and that turn\'s end does not put it back on the band', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  const said = pressSends(on)
  on('turn.complete', ($, e) => ({ text: e.answer }))
  // The prompt typed between is about something else: the judgement settles none of the open questions.
  on('model.complete', () => ({ value: { isAnswered: true as const, text: '{"settled": []}', usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '出样稿', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__ask', tool_use_id: 'q1', question: '菜单那项去掉还是保留？', options: ['去掉', '保留'] })
  await $.turn.complete({ answer: '样稿在这。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await $.prompt.submit({ text: '接着做导入', wait: false, origin: COMPOSER })
  await clock.settle()
  // That turn runs; the person answers on the work items tab (2026-11-25: pressed twice, the card still there, and the
  // band asked it again after the turn).
  await $.command.run({ command: 'gemworks', args: 'board items', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' ')).toMatch(/待你决定.*菜单那项去掉还是保留？/)
  await pane.press({ key: 'ask-0-0' })
  await clock.settle()
  expect(said.at(-1)).toBe('菜单那项去掉还是保留？：去掉')
  await pane.unmount()
  pane = await mount()
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' '), 'gone from the board at once').not.toMatch(/菜单那项去掉还是保留？/)
  await pane.unmount()
  await $.turn.complete({ answer: '导入做好了。', durationMs: 5, isAborted: false, turnId: 't2', reason: 'answer' })
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(shown((await band.drawn()) as unknown as Drawn).join(' '), 'not asked again').not.toMatch(/菜单那项去掉还是保留？/)
  await band.unmount()
})

test('a draft handed to git commit as its message is no artifact: not recorded at the turn\'s end, and taken out again where an earlier turn recorded it', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Write' }, () => ({ result: { type: 'create' }, text: 'written' }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.tool.call({ tool: 'Write', tool_use_id: 'w1', file_path: '/tmp/scratch/msg.txt', content: 'gemworks 0.2.64: x' })
  await $.tool.call({ tool: 'Write', tool_use_id: 'w2', file_path: '/tmp/scratch/page.html', content: '<title>样稿</title>' })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'S=/tmp/scratch && rtk git commit -F $S/msg.txt 2>&1 | tail -1' })
  await clock.advance(1)
  await $.turn.complete({ answer: '已提交。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const sent = w.sent.filter((r) => r.op === 'artifacts')
  expect(sent.map((r) => [r.elsewhere ?? null, r.notMade ?? null])).toEqual([[['/tmp/scratch/page.html'], ['/tmp/scratch/msg.txt']]])
})

test('a visual drawn inline has no file or link of its own: it is kept as a page in the project\'s .geml/visuals/, named by its title, among the turn\'s artifacts', async ($, on) => {
  const w = world(on)
  w.sessionsDir = `${ROOT}/.geml/sessions`
  on('tool.call', { tool: 'mcp__visualize__show_widget' }, () => ({ result: 'Content rendered and shown to the user.', text: 'Content rendered and shown to the user.' }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.tool.call({ tool: 'mcp__visualize__show_widget', tool_use_id: 'v1', title: 'coach_flow_v3', loading_messages: ['画'], widget_code: '<div class="pane">流程页</div>' })
  await clock.advance(1)
  await $.turn.complete({ answer: '样稿在这。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const page = `${ROOT}/.geml/visuals/coach_flow_v3.html`
  expect(w.files.get(page) ?? '', 'the page: the widget whole').toContain('<div class="pane">流程页</div>')
  expect(w.sent.filter((r) => r.op === 'artifacts').flatMap((r) => (r.elsewhere as string[] | undefined) ?? []), 'an artifact of the turn').toEqual([page])
})

test('a commit draft named the Git Bash way on Windows (/c/Users/…) is the file the write tool named C:\\Users\\…: no artifact either', async ($, on) => {
  const w = world(on)
  on('tool.call', { tool: 'Write' }, () => ({ result: { type: 'create' }, text: 'written' }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  const clock = await start($, on)
  w.cwd = 'C:/work/app'
  await clock.advance(1)
  await $.tool.call({ tool: 'Write', tool_use_id: 'w1', file_path: 'C:\\Users\\me\\scratch\\msg.txt', content: 'gemworks 0.2.80: x' })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'git -c user.name=me commit -q -F /c/Users/me/scratch/msg.txt' })
  await clock.advance(1)
  await $.turn.complete({ answer: '已提交。', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' })
  await clock.advance(1)
  const sent = w.sent.filter((r) => r.op === 'artifacts')
  expect(sent.map((r) => r.notMade ?? null), 'the draft, by its drive').toEqual([['C:/Users/me/scratch/msg.txt']])
  expect(sent.flatMap((r) => (r.elsewhere as string[] | undefined) ?? []).filter((p) => /msg\.txt$/.test(p)), 'not recorded').toEqual([])
})

test('整理: a message typed mid-turn is picked on its own; its row id is learned from the transcript before the split is handed over, and one the transcript does not hold stops it', async ($, on) => {
  const w = world(on)
  const prompted = pressSends(on)
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; options: { label: string }[] }[])[0]!
    return { result: { questions: e.questions, answers: { [q.question]: q.options[0]!.label } }, text: q.options[0]!.label }
  })
  mock.session(on)
  const clock = await start($, on)
  await $.prompt.submit({ text: '改看板。', wait: false, origin: COMPOSER })
  await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text: '改看板。' }] }, door: 'prompt', origin: COMPOSER, uuid: 'row-aaaa' })
  // Typed while the turn ran: the host stores no prompt row for it.
  await $.prompt.submit({ text: '顺便看下记忆', wait: false, origin: COMPOSER })
  await $.prompt.submit({ text: '提交。', wait: false, origin: COMPOSER })
  await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text: '提交。' }] }, door: 'prompt', origin: COMPOSER, uuid: 'row-cccc' })
  const at = new Date(clock.now()).toISOString()
  w.turnIds = ['row-aaaa', 'row-cccc']
  w.queued = [{ uuid: 'att-1', text: '顺便看下记忆', at }]
  await $.command.run({ command: 'gemworks', args: 'board sessions', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: { ...PANE, bodyColumns: 120 } })
  let pane = await mount()
  const rows = (await pane.findAll({ type: 'Button' })).filter((b) => String(b.key).startsWith('open-prompt-'))
  const middle = String(rows[1]!.key)
  await pane.press({ key: 'tidy-on' })
  await pane.unmount()
  pane = await mount()
  await pane.press({ key: middle })
  await pane.unmount()
  pane = await mount()
  await pane.press({ key: 'split-picked' })
  expect(prompted.at(-1), 'its queued record named').toContain('split --uuids att-1')
  await pane.unmount()
  // One the transcript does not hold: nothing handed over, and said why.
  w.queued = []
  await $.prompt.submit({ text: '再插一句', wait: false, origin: COMPOSER })
  await $.prompt.submit({ text: '收尾。', wait: false, origin: COMPOSER })
  await $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text: '收尾。' }] }, door: 'prompt', origin: COMPOSER, uuid: 'row-eeee' })
  pane = await mount()
  const again = (await pane.findAll({ type: 'Button' })).filter((b) => String(b.key).startsWith('open-prompt-'))
  await pane.press({ key: String(again[1]!.key) })
  await pane.unmount()
  pane = await mount()
  const before = prompted.length
  await pane.press({ key: 'split-picked' })
  await pane.unmount()
  expect(prompted.length, 'nothing handed over').toBe(before)
  expect(w.toasts.at(-1)).toBe('有 1 条在对话记录里找不到，没有交给模型')
})


test('the band keeps the line a plugin below it drew (gemsbang\'s) under its own: the engine draws one band, so a plugin above draws for both', async ($, on) => {
  world(on)
  on('ui.render', { component: 'AbovePrompt' }, ($, e) => { const { Text } = $.ui.resolve(e); return h(Text, { key: 'below' }, '@ xiaoping 空闲') })
  await start($, on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const text = await bandText($, surface)
    const at = text.indexOf('@ xiaoping 空闲')
    expect(at > 0 && text.endsWith('@ xiaoping 空闲'), `${surface}: ${text}`).toBe(true)
    expect(text.slice(0, at), surface).toContain('进行中 feat/x · build')
  }
})

test('the band\'s screenshot button, on the desktop app only: its hover says which key pastes, and a press starts the system\'s region capture with no word of its own', async ($, on) => {
  const w = world(on)
  w.platform = 'win32'
  on('session.attach', ($, e) => ({ clientId: e.clientId }))
  const clock = await start($, on)
  const desktop = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await desktop.find({ type: 'Button', key: 'capture' }), 'left of the board\'s icon').toBeDefined()
  // The hover scope is the nearest keyed Box: the card must sit inside the icon's own, or the pointer on it lights nothing.
  const inside = (el: Drawn | string, key: string): Drawn | undefined => typeof el === 'string' ? undefined : keyOf(el) === key ? el : (el.children ?? []).map((c) => inside(c, key)).find((x) => x !== undefined)
  const icon = inside((await desktop.drawn()) as unknown as Drawn, 'capture-icon')
  expect(icon, 'the icon\'s keyed box').toBeDefined()
  // Beside the board's icon, a cell between them: each keeps its padding on the outside only.
  const group = inside((await desktop.drawn()) as unknown as Drawn, 'band-icons')
  expect((group?.children ?? []).map((c) => typeof c === 'string' ? c : keyOf(c))).toEqual(['capture-icon', 'board-icon'])
  expect(icon?.props).toMatchObject({ paddingLeft: 1, paddingRight: 0 })
  const boardIcon = inside(group as Drawn, 'board-icon')
  expect(boardIcon?.props).toMatchObject({ paddingLeft: 0, paddingRight: 1 })
  expect(JSON.stringify(boardIcon), 'the board as bars lying down, longest on top').toContain('<rect x=\\"4\\" y=\\"3\\" width=\\"16\\" height=\\"5\\" rx=\\"1\\"/>')
  // A drawn element carries its hover beside its props.
  const card = (el: Drawn | string): Drawn | undefined => typeof el === 'string' ? undefined : el.props?.display === 'none' && (el as { hover?: { display?: string } }).hover?.display === 'flex' ? el : (el.children ?? []).map(card).find((x) => x !== undefined)
  const hidden = card(icon as Drawn)
  expect(hidden && JSON.stringify(hidden), 'a card inside it, shown under the pointer').toContain('框选要截的地方，截好后在输入框按 Ctrl+V')
  expect(hidden?.children?.[0], 'wrapped, not cut: the paste key is at its end, and the desktop\'s bubble is narrower than the line').toMatchObject({ type: 'Text', props: { wrap: 'wrap' } })
  const toasts = w.toasts.length
  await desktop.press({ key: 'capture' })
  await clock.settle()
  expect(w.toasts.length, 'the press says nothing: the hover already did').toBe(toasts)
  expect(w.launched, 'Snipping Tool\'s region capture, as Win+Shift+S starts it').toEqual([['explorer.exe', 'ms-screenclip:']])
  await desktop.unmount()
  // Remote Control on, a phone attached: the desktop's band keeps the button, the phone's has none.
  await $.session.attach({ surface: 'mobile', clientId: 'phone-1' })
  const both = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await both.find({ type: 'Button', key: 'capture' }), 'with Remote Control on').toBeDefined()
  await both.unmount()
  for (const surface of ['terminal', 'mobile'] as const) {
    const band = await $.ui.mount({ plugin: 'gemworks', surface, component: 'AbovePrompt', props: BAND })
    expect(await band.find({ type: 'Button', key: 'capture' }), surface).toBeUndefined()
    await band.unmount()
  }
})

test('n 条提议 on the band is a press: the flow tab opens, the proposal on top with 加上 and 不用', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  w.files.set(`${ROOT}/.geml/proposals.geml`, '=== meta\ntitle = "提议"\n===\n\n=== data {#proposals format=jsonl}\n{"id":"p1","kind":"new-flow","flow":"spec","title":"写规范","steps":[{"id":"s1","title":"定位项目","need":"说明改哪个项目","judge":"you","prevents":"改错地方"}],"why":"近 7 天纠正 10 次","at":"2026-11-06T07:55:13.130Z","by":"gemworks","status":"open"}\n===\n')
  const clock = await start($, on)
  await clock.settle()
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect((await band.find({ type: 'Button', key: 'band-proposals' }))?.props?.label).toBe('1 条提议')
  const opened = w.opened
  await band.press({ key: 'band-proposals' })
  expect(w.opened, 'the press opens the board').toBe(opened + 1)
  await band.unmount()
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'on the flow tab, the proposal on top').toContain('新流程「写规范」')
  expect(await pane.find({ type: 'Button', key: 'proposal-yes-p1' })).toBeDefined()
  await pane.unmount()
})

test('a project\'s own flow still showing a name gemworks has since changed: the model is asked once a session to draft new words; the flow tab offers them with 采纳 and 不要; the flow file changed is read again', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  let seen: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    seen = e.context
    return { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }
  })
  const clock = await start($, on)
  await clock.settle()
  const asked = () => (seen ?? []).filter((l) => l.includes('still shows step names'))
  await send($, '接着做')
  expect(asked(), 'the old name with what it is now').toHaveLength(1)
  expect(asked()[0]).toContain('confirm «你确认» (now «验收»)')
  await send($, '再来')
  expect(asked(), 'asked once a session').toEqual([])

  const proposed = await $.tool.call({ tool: 'mcp__gemworks__propose', tool_use_id: 'p1', proposals: [{ kind: 'rename', flow: 'bugfix', steps: [{ id: 'confirm', title: '验收' }, { id: 'fix', title: '修', need: '每次只改一处' }], why: '旧名' }] })
  expect(JSON.stringify(proposed)).toContain('Proposed 1')
  const id = /"id":"(\w+)","kind":"rename"/.exec(w.files.get(`${ROOT}/.geml/proposals.geml`) ?? '')?.[1] ?? ''
  expect(id).not.toBe('')
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'band-proposals' })
  await band.unmount()
  let pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'each step, the old words beside the new').toContain('2 个步骤换新名字')
  expect(words).toContain('「你确认」→「验收」')
  expect(words).toContain('「修」：一个猜测一版 → 每次只改一处')
  await pane.press({ key: `proposal-yes-${id}` })
  await clock.settle()
  const flow = w.files.get(`${ROOT}/.geml/coach/bugfix.geml`) ?? ''
  expect(flow, 'written into the project\'s own flow, the ids kept').toMatch(/"confirm": \{\s*"title": "验收"/)
  expect(flow).toMatch(/"fix": \{\s*"title": "修",\s*"description": "每次只改一处"/)
  await pane.unmount()

  // The project's flow changed by hand: the next prompt reads it again, with no new version of the plugin.
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, flow.replace('"title": "修"', '"title": "动手修"'))
  await send($, '改了流程')
  pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' '), 'the name changed by hand').toContain('动手修')
  await pane.unmount()
})

test('a step the project took out of the shipped flow stands crossed out where it stood; 加回来 asks, then puts it back into the project\'s flow and keeps it as accepted', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  // The flow the plugin ships, which this project's own took 找根因, 先写会失败的测试 and 验证 out of.
  w.shipped.set('/flows/starter/bugfix.geml', '=== meta\ntitle = "bugfix"\nprofile = "geml-statechart/v1"\n===\n\n=== diagram {#flow format=geml-statechart caption="bugfix"}\n{"initial":"reproduce","states":{"reproduce":{"title":"复现","description":"版本已确认","judge":"model"},"rootcause":{"title":"找根因","description":"说得出为什么坏","judge":"model"},"failtest":{"title":"先写会失败的测试","description":"有一个现在会失败、能复现问题的测试","judge":"model"},"fix":{"title":"修","description":"一个猜测一版","judge":"model"},"verify":{"title":"验证","description":"测试通过","judge":"fact"},"confirm":{"title":"你确认","description":"你按过说对","judge":"you"},"done":{"title":"完成","final":true}},"transitions":[{"from":"reproduce","to":"rootcause"},{"from":"rootcause","to":"failtest"},{"from":"failtest","to":"fix"},{"from":"fix","to":"verify"},{"from":"verify","to":"confirm"},{"from":"confirm","to":"done"},{"from":"confirm","to":"reproduce","guard":"你说没好"}]}\n===\n')
  const asked: string[] = []
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string }[])[0]!
    asked.push(q.question)
    return { result: { questions: e.questions, answers: { [q.question]: '恢复' } }, text: '恢复' }
  })
  const clock = await start($, on)
  await clock.settle()
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const mount = () => $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  let pane = await mount()
  await pane.press({ key: 'tab-flow' })
  await pane.unmount()
  pane = await mount()
  await pane.press({ key: 'manual-idle-bugfix' })
  await pane.unmount()
  pane = await mount()
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words, 'the steps the shipped flow has and this one lacks, each after the step it followed').toMatch(/复现 · 版本已确认 .*找根因 · 说得出为什么坏 参考里有 \[恢复\] 先写会失败的测试 · .* 参考里有 \[恢复\] 修 · 一个猜测一版 .*验证 · 测试通过 参考里有 \[恢复\]/)
  const crossed = findKey((await pane.drawn()) as unknown as Drawn, 'step-bugfix-missing-verify') as Drawn
  expect(JSON.stringify(crossed), 'crossed out').toContain('"strikethrough":true')
  await pane.press({ key: 'flow-step-back-bugfix-verify' })
  await clock.settle()
  expect(asked, 'asked first').toEqual(['把「验证」恢复到bugfix？之后此类工作都要经过这一步。'])
  const flow = w.files.get(`${ROOT}/.geml/coach/bugfix.geml`) ?? ''
  expect(flow, 'back after 修, the way on rewired through it').toMatch(/"verify": \{\s*"title": "验证"/)
  expect(flow).toMatch(/"from": "fix",\s*"to": "verify"/)
  expect(flow).toMatch(/"from": "verify",\s*"to": "confirm"/)
  expect(w.files.get(`${ROOT}/.geml/proposals.geml`) ?? '', 'kept as accepted, by the shipped flow, for the flow\'s growth').toMatch(/"kind":"add-step","flow":"bugfix","after":"fix".*"why":"从参考加回来".*"by":"reference","status":"accepted"/)
  await pane.unmount()
  pane = await mount()
  expect(findKey((await pane.drawn()) as unknown as Drawn, 'step-bugfix-missing-verify'), 'no longer missing').toBeUndefined()
  expect(findKey((await pane.drawn()) as unknown as Drawn, 'step-bugfix-verify'), 'a step of the flow again').toBeDefined()
  await pane.unmount()
})

test('a project on the light flows, with no workflow of its own: the band still has the screenshot button, and the sessions tab says where the session runs', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.platform = 'win32'
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  const clock = await start($, on)
  await clock.settle()
  const band = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ type: 'Button', key: 'board' }), 'the light flows have a board').toBeDefined()
  expect(await band.find({ type: 'Button', key: 'capture' }), 'the bridge said which system, workflow or none').toBeDefined()
  await band.unmount()
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-sessions' })
  expect(shown((await pane.drawn()) as unknown as Drawn)).toContain('运行于 build-box · app · feat/x')
  await pane.unmount()
  // No work item's row under the header: its own rule alone above the tabs, not two in a row.
  const desk = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  const rules = (el: Drawn | string): string[] => typeof el === 'string' ? [] : [...(/^rule-/.test(String(keyOf(el) ?? '')) ? [String(keyOf(el))] : []), ...(el.children ?? []).flatMap(rules)]
  const drawnRules = rules((await desk.drawn()) as unknown as Drawn)
  expect(drawnRules.slice(0, 2)).toEqual(['rule-top', 'rule-tabs'])
  expect(drawnRules).not.toContain('rule-head')
  await desk.unmount()
})

test('the screenshot button on macOS says ⌘V and asks for the permission once', async ($, on) => {
  const w = world(on)
  w.platform = 'darwin'
  const clock = await start($, on)
  const mac = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  expect(await mac.find({ type: 'Text', text: /截好后在输入框按 ⌘V（第一次会问屏幕录制权限）$/ })).toBeDefined()
  await mac.press({ key: 'capture' })
  await clock.settle()
  expect(w.launched).toEqual([['screencapture', '-i', '-c']])
  await mac.unmount()
})

test('the screenshot button on Linux with no capture tool installed: a press says which to install', async ($, on) => {
  const w = world(on)
  const clock = await start($, on)
  const linux = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'AbovePrompt', props: BAND })
  await linux.press({ key: 'capture' })
  await clock.settle()
  expect(w.launched, 'flameshot, gnome-screenshot and spectacle are not installed here').toEqual([])
  expect(w.toasts.at(-1)).toBe('没找到截图工具：装 flameshot 或 gnome-screenshot 后再点')
  await linux.unmount()
})

test('an outward action is asked about before it runs, with no workflow: 本次放行 runs it, 不放行 or a question put away holds it, 始终放行 runs it unasked after; 删除 on the tools tab asks again', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.outward = ['Bash(npm test)']
  const ran: string[] = []
  on('tool.call', { tool: 'Bash' }, ($, e) => { ran.push(String(e.command)); return { result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' } })
  const asked: { question: string; header?: string; options: string[] }[] = []
  const answers: (string | null)[] = ['本次放行', '拒绝', null, '始终放行', '删除']
  on('tool.call', { tool: 'AskUserQuestion' }, ($, e) => {
    const q = (e.questions as { question: string; header?: string; options: { label: string }[] }[])[0]!
    asked.push({ question: q.question, header: q.header, options: q.options.map((o) => o.label) })
    const a = answers.shift() ?? null
    // Put away: the engine's question gives no answer.
    if (a === null) return { deny: 'the person put the question away' }
    return { result: { questions: e.questions, answers: { [q.question]: a } }, text: a }
  })
  const clock = await start($, on)
  expect(w.sent.some((r) => r.op === 'outward'), 'no session start reads the dictionary').toBe(false)
  const call = (id: string, command: string) => $.tool.call({ tool: 'Bash', tool_use_id: id, command })
  await call('b0', 'git status && npm test')
  expect(asked, 'nothing outward: nothing asked').toEqual([])
  await call('b1', 'git push origin main')
  expect(w.sent.filter((r) => r.op === 'outward'), 'read once, when an outward action first comes').toHaveLength(1)
  expect(asked[0]).toEqual({ question: 'gemworks：推到远端：git push origin main，放行吗？', header: '对外动作', options: ['本次放行', '始终放行', '拒绝'] })
  expect(ran, '本次放行 runs it').toContain('git push origin main')
  const held = await call('b2', 'rtk git push')
  expect(String(held.deny), '不放行 holds it, and the model is told to ask').toMatch(/did not let this outward action through \(Bash\(git push\*\)\): ask them/)
  const away = await call('b3', 'git push --tags')
  expect(String(away.deny), 'a question put away holds it too').toMatch(/did not let this outward action through/)
  expect(ran.filter((c) => c.includes('push')), 'neither ran').toEqual(['git push origin main'])
  await call('b4', 'git push origin dev')
  expect(w.outward, '始终放行 is written into the dictionary').toEqual(['Bash(npm test)', 'Bash(git push*)'])
  await call('b5', 'git push origin dev')
  expect(asked, 'let through: not asked again').toHaveLength(4)
  expect(ran.filter((c) => c === 'git push origin dev')).toHaveLength(2)
  // The tools tab, with no workflow: the action let through with 删除, which asks first and takes it out.
  await $.command.run({ command: 'gemworks', args: 'board', origin: COMPOSER, presentation: PRESENTATION })
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'terminal', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-tools' })
  await clock.settle()
  expect(await pane.find({ type: 'Text', text: '对外动作' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: '次数为近两天的实际调用。' }), 'no workflow: the tools that ran are listed too, with nothing to classify them as').toBeDefined()
  await pane.press({ key: 'outward-forget-Bash(git push*)' })
  await clock.settle()
  expect(asked.at(-1)?.question).toMatch(/^删除 .*git push.*？之后它再要运行时会先问你。$/)
  expect(w.outward, '删除 takes it out').toEqual(['Bash(npm test)'])
  answers.push('拒绝')
  const again = await call('b6', 'git push origin dev')
  expect(asked, 'asked again').toHaveLength(6)
  expect(String(again.deny)).toMatch(/did not let this outward action through/)
  await pane.unmount()
})

test('what another session did to an item after this one last read the record stands: the work tool reads it again first, and a report naming no status leaves a closed item closed', async ($, on) => {
  const w = world(on)
  w.sessionsDir = LOGS
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX)
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const clock = await start($, on)
  await clock.advance(1)
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  const made = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: '导出跳过不留', flow: 'bugfix', needs: '你按一次跳过' }] })
  const id = /#(\w+)/.exec(String(made.text ?? made.result))?.[1] ?? ''
  expect(id).not.toBe('')
  // Closed on another session's board while this session's turn runs: this session has not read the record since.
  await clock.advance(1000)
  const at = new Date(clock.now()).toISOString()
  w.files.set(`${LOGS}/claude-code-other.jsonl`, [
    { t: 'session', id: 'other', host: 'claude-code', at },
    { t: 'item', turn: 1, at, id, flow: 'bugfix', title: '导出跳过不留', state: 'reproduce', needs: '你按一次跳过', goal: '', status: 'done', met: [] },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n')
  await clock.advance(1000)
  const told = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w2', items: [{ id, title: '导出跳过不留', flow: 'bugfix', needs: '等你看' }] })
  expect(String(told.text ?? told.result), 'still closed').toContain(', done)')
  const again = await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w3', items: [{ id, title: '导出跳过不留', flow: 'bugfix', status: 'open' }] })
  expect(String(again.text ?? again.result), 'taken up again when said').not.toContain(', done)')
})


test('a rule on watch lets the call it would hold run and counts it in the project\'s rules, with when and during which work and none of the call\'s words; 开始拦 on its card makes it hold', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  const ran: string[] = []
  on('tool.call', { tool: 'Bash' }, ($, e) => { ran.push(String(e.command)); return { result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' } })
  on('prompt.submit', ($, e) => ({ text: e.text }))
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  const RULES = `${ROOT}/.geml/rules.geml`
  const kept = (): Record<string, unknown>[] => String(w.files.get(RULES) ?? '').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Record<string, unknown>)
  const file = (r: Record<string, unknown>[]) => `=== meta\ntitle = "规定"\n===\n\n=== data {#rules format=jsonl}\n${r.map((x) => `${JSON.stringify(x)}\n`).join('')}===\n`
  const rule = { id: 'r1', flow: 'bugfix', requires: 'confirm', key: 'Bash(node scripts/sync-dev.mjs*)', text: '三道门都过才同步', why: '', at: '2026-12-01T00:00:00.000Z', watch: true }
  w.files.set(RULES, file([rule]))
  const clock = await start($, on)
  // The rules are read behind the start.
  await clock.settle()
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: '导出跳过不留', flow: 'bugfix', needs: '你按一次跳过' }] })
  const call = (id: string, command: string) => $.tool.call({ tool: 'Bash', tool_use_id: id, command })
  expect((await call('b1', 'node scripts/sync-dev.mjs ../dev --token abcDEF123456')).deny, 'on watch: through').toBeUndefined()
  expect((await call('b2', 'npm test')).deny).toBeUndefined()
  expect(ran).toEqual(['node scripts/sync-dev.mjs ../dev --token abcDEF123456', 'npm test'])
  const seen = kept()[0]?.['seen'] as { at: string; item: string }[]
  expect([kept()[0]?.['would'], seen.map((x) => x.item), kept()[0]?.['held']], 'counted once, with the work it came during').toEqual([1, ['导出跳过不留'], undefined])
  expect(Number.isNaN(Date.parse(seen[0]!.at)), 'and when').toBe(false)
  expect(String(w.files.get(RULES)), 'the call\'s own words are written nowhere').not.toMatch(/abcDEF|--token|\.\.\/dev/)
  // The flow tab's card for it, and 开始拦.
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-flow' })
  const words = shown((await pane.drawn()) as unknown as Drawn).join(' ')
  expect(words).toContain('规定「三道门都过才同步」本来会拦的调用：1 次')
  expect(words).toMatch(/本来会拦：\d\d-\d\d \d\d:\d\d，在做「导出跳过不留」/)
  await pane.press({ key: 'rule-hold-r1' })
  await pane.unmount()
  expect([kept()[0]?.['watch'], kept()[0]?.['would'], kept()[0]?.['seen']], 'it holds, and what it counted goes').toEqual([undefined, undefined, undefined])
  const held = await call('b3', 'node scripts/sync-dev.mjs ../dev')
  expect(String(held.deny)).toMatch(/规定：三道门都过才同步（「导出跳过不留」的「你确认」还没满足）/)
  expect(ran, 'held before it ran').toHaveLength(2)
  expect(kept()[0]?.['held']).toBe(1)
  // The rules file is read again before a count is written, so what another session's board did since stands. Put back
  // on watch there, the rule counts here; let hold there, it holds here, and this session's count does not put it back on watch.
  w.files.set(RULES, file([rule]))
  expect((await call('b4', 'node scripts/sync-dev.mjs ../dev')).deny, 'on watch again elsewhere: through, though this session last saw it hold').toBeUndefined()
  expect(kept()[0]?.['would']).toBe(1)
  w.files.set(RULES, file([{ ...rule, watch: undefined }]))
  expect(String((await call('b5', 'node scripts/sync-dev.mjs ../dev')).deny), 'let hold elsewhere: held here at once').toMatch(/规定：三道门都过才同步/)
  expect([kept()[0]?.['watch'], kept()[0]?.['held']], 'and not put back on watch by this session').toEqual([undefined, 1])
  // A rules file that cannot be read whole just then (emptied, or cut short while another process writes it) takes no
  // hold off: the rule stays as this session has it. And nothing is written back over a file whose rules are not known.
  for (const broken of ['', '=== meta\ntitle = "规定"\n===\n', file([rule]).slice(0, -5)]) {
    w.files.set(RULES, broken)
    expect(String((await call('b6', 'node scripts/sync-dev.mjs ../dev')).deny), `held though the file read ${JSON.stringify(broken.slice(-30))}`).toMatch(/规定：三道门都过才同步/)
    expect(w.files.get(RULES), 'left as it was found').toBe(broken)
  }
  // Taken out on another session's board (its file says so): the call goes through, and no count brings the rule back.
  w.files.set(RULES, file([]))
  expect((await call('b7', 'node scripts/sync-dev.mjs ../dev')).deny).toBeUndefined()
  expect(kept()).toEqual([])
  // A rule made on another session's board is known here from the next prompt on, though this session holds none: it counts.
  w.files.set(RULES, file([{ ...rule, id: 'r2' }]))
  await $.prompt.submit({ text: '再同步一次', wait: false, origin: COMPOSER })
  await clock.settle()
  expect((await call('b8', 'node scripts/sync-dev.mjs ../dev')).deny).toBeUndefined()
  expect([kept()[0]?.['id'], kept()[0]?.['would']]).toEqual(['r2', 1])
  // The file taken away by the person: there are no rules, the call goes through, and no count brings the file back.
  w.files.delete(RULES)
  expect((await call('b9', 'node scripts/sync-dev.mjs ../dev')).deny).toBeUndefined()
  expect(w.files.has(RULES)).toBe(false)
})

test('a rules file whose closing line is lost still holds what it reads, from the session\'s start, and is not written over; 开始拦 on such a file says why nothing changed', async ($, on) => {
  const w = world(on)
  w.workflow = false
  w.sessionsDir = LOGS
  const ran: string[] = []
  on('tool.call', { tool: 'Bash' }, ($, e) => { ran.push(String(e.command)); return { result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' } })
  on('prompt.submit', ($, e) => ({ text: e.text }))
  w.files.set(`${ROOT}/.geml/coach/bugfix.geml`, BUGFIX_JUDGED)
  const RULES = `${ROOT}/.geml/rules.geml`
  const holds = { id: 'r1', flow: 'bugfix', requires: 'confirm', key: 'Bash(node scripts/sync-dev.mjs*)', text: '三道门都过才同步', why: '', at: '2026-12-01T00:00:00.000Z' }
  const watches = { id: 'r2', flow: 'bugfix', requires: 'confirm', key: 'Bash(npm publish*)', text: '确认了才发布', why: '', at: '2026-12-01T00:00:00.000Z', watch: true }
  // As a hand edit leaves it: the block opened, its rules there, the === that closes it gone.
  const open = `=== meta\ntitle = "规定"\n===\n\n=== data {#rules format=jsonl}\n${JSON.stringify(holds)}\n${JSON.stringify(watches)}\n`
  w.files.set(RULES, open)
  const clock = await start($, on)
  await clock.settle()
  await $.prompt.submit({ text: '导出跳过还是存了', wait: false, origin: COMPOSER })
  await $.tool.call({ tool: 'mcp__gemworks__work', tool_use_id: 'w1', items: [{ title: '导出跳过不留', flow: 'bugfix', needs: '你按一次跳过' }] })
  const call = (id: string, command: string) => $.tool.call({ tool: 'Bash', tool_use_id: id, command })
  expect(String((await call('b1', 'node scripts/sync-dev.mjs ../dev')).deny), 'held, as before there was any watch').toMatch(/规定：三道门都过才同步/)
  expect((await call('b2', 'npm publish')).deny, 'the one on watch holds nothing').toBeUndefined()
  expect(ran).toEqual(['npm publish'])
  expect(w.files.get(RULES), 'no count is written over a file that may hold more than was read').toBe(open)
  // Its card is there; 开始拦 changes nothing and says why.
  const pane = await $.ui.mount({ plugin: 'gemworks', surface: 'desktop', component: 'Pane', requestId: 'gemworks-board', props: PANE })
  await pane.press({ key: 'tab-flow' })
  expect(shown((await pane.drawn()) as unknown as Drawn).join(' ')).toContain('规定「确认了才发布」还没遇到会拦的调用')
  const toasts = w.toasts.length
  await pane.press({ key: 'rule-hold-r2' })
  await pane.unmount()
  expect(w.files.get(RULES)).toBe(open)
  expect(w.toasts.slice(toasts).join(' ')).toContain('规定文件读不全')
})
