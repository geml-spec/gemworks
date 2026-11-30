// The expert critique in the plugin (core/critique.ts): the lenses read through the bridge, the brief that tells the
// model to run them once an item's critique is due, the findings tool, the findings still waiting on the person; and
// the triage on the work items tab, drawn as sketch A of 2026-11-29 has it (coach.ts triageRows) — under its item one
// line (how many, each severity in its colour, the presses at the right end); unfolded, a heading per severity, each
// finding a line whose columns line up from row to row (the title, cut; the lenses in a column of one width; 收 / 不收 /
// 以后 in cells of one width, the chosen one filled). Split from register.tsx, the plugin module, which calls these: each
// file the plugin ships stays under the 256 KiB Anthropic's plugin directory reads whole.
import type { EngineInterface, ToolCallResult } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { GemworksJson } from './state'
import type { BoardRow, FindingLine } from '../dist/shell/board.js'
import type { Pressable } from '../dist/shell/actions.js'
import { toneProps } from '../dist/shell/band.js'
import { critiqueAgentItem, critiqueBrief, critiqueDue, critiqueMet, CRITIQUE_DAILY, findingsOf, lensesForSize, pendingTriage, readFindings, spendOf, spentSince, unreviewedEvent } from '../dist/core/critique.js'
import type { PendingTriage } from '../dist/core/critique.js'
import { lensesFor, type Lens } from '../dist/core/lenses.js'
import { currentTurn } from '../dist/core/session-log.js'
import type { SessionSummary } from '../dist/core/session-log.js'
import type { WorkItem } from '../dist/core/work.js'
import { toolArgs } from '../dist/shell/readers.js'
import type { T } from '../dist/shell/text.js'
import { appendOwn, bridge, coachFlows, loadProjectSessions, nowIso, press, readSettings, signoffAfter, workItems } from './register.tsx'

// The atoms these read and update, declared as register.tsx declares the ones it shares: the same plugin and key is the
// same value, and the validator reads a state source only from an atom made in the file that reads it.
const sessionsDirAtom = atom({ plugin: 'gemworks', key: 'sessionsDir' } as const, null as string | null)
const projectSessionsAtom = atom({ plugin: 'gemworks', key: 'projectSessions' } as const, [] as GemworksJson)
const lensesAtom = atom({ plugin: 'gemworks', key: 'lenses' } as const, null as GemworksJson)
const critiqueToldAtom = atom({ plugin: 'gemworks', key: 'critiqueTold' } as const, [] as string[])
const critiqueAgentsAtom = atom({ plugin: 'gemworks', key: 'critiqueAgents' } as const, null as GemworksJson)
const critiqueRunsAtom = atom({ plugin: 'gemworks', key: 'critiqueRuns' } as const, null as GemworksJson)
const critiqueHeldAtom = atom({ plugin: 'gemworks', key: 'critiqueHeld' } as const, [] as string[])

/** The start of the person's day, as an ISO time: the daily limit counts from it. */
async function dayStart($: EngineInterface): Promise<string> {
  const d = new Date(await $.clock.now().catch(() => Date.now()))
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

/** A subagent started: one whose description says it critiques a work item (`critique #<id> <lens>`) is kept, to count its cost. */
export async function critiqueSpawned($: EngineInterface, description: string, agentId: string | undefined): Promise<void> {
  const item = critiqueAgentItem(description)
  if (item === undefined || agentId === undefined) return
  await update($, critiqueAgentsAtom, (was) => ({ ...((was ?? {}) as Record<string, string>), [agentId]: item }) as unknown as GemworksJson)
  await update($, critiqueRunsAtom, (was) => { const runs = (was ?? {}) as Record<string, number>; return { ...runs, [item]: (runs[item] ?? 0) + 1 } as unknown as GemworksJson })
}

/** A subagent's run ended: a critique's, its cost into this session's log (core/critique.ts spendOf), where the daily limit reads it. */
export async function critiqueSpent($: EngineInterface, agentId: string, usage: Parameters<typeof spendOf>[0]): Promise<void> {
  const agents = ((await read($, critiqueAgentsAtom)) ?? {}) as Record<string, string>
  const item = agents[agentId]
  if (item === undefined) return
  await update($, critiqueAgentsAtom, (was) => Object.fromEntries(Object.entries((was ?? {}) as Record<string, string>).filter(([k]) => k !== agentId)) as unknown as GemworksJson)
  const tokens = spendOf(usage)
  if (tokens <= 0 || (await read($, sessionsDirAtom)) === null) return
  const at = await nowIso($)
  await appendOwn($, (so) => [{ t: 'spend', turn: currentTurn(so), at, item, agent: agentId, tokens }])
  await loadProjectSessions($)
}

/**
 * The band's word on the critique: the findings waiting on the person (a press to the work items tab, where they are
 * triaged); else, a critique held for the day's limit (a press to the tools tab, where the spend is).
 */
export async function critiqueBand($: EngineInterface, t: T): Promise<Pressable | undefined> {
  const left = pendingTriage(((await read($, projectSessionsAtom)) as unknown as SessionSummary[] | null) ?? [], await workItems($)).reduce((n, x) => n + x.left.length, 0)
  if (left > 0) return { key: 'band-critique', label: t('评论：{0} 条待处理', left), action: { op: 'open-board', tab: 'items' } }
  if (((await read($, critiqueHeldAtom)) ?? []).length > 0) return { key: 'band-critique', label: t('评论：今天评论额度用完了'), action: { op: 'open-board', tab: 'tools' } }
  return undefined
}

/** The findings of an item's critique still waiting on the person's word; undefined when none wait. */
export async function waitingTriage($: EngineInterface, id: string): Promise<PendingTriage | undefined> {
  return pendingTriage(((await read($, projectSessionsAtom)) as unknown as SessionSummary[] | null) ?? [], await workItems($)).find((x) => x.item.id === id)
}

/** The critique's lenses, from the bridge, read once a session; none when it does not answer. */
async function lensesKept($: EngineInterface): Promise<Lens[]> {
  const kept = (await read($, lensesAtom)) as unknown as Lens[] | null
  if (kept !== null) return kept
  const res = await bridge($, { op: 'lenses' }).catch(() => undefined)
  if (res === undefined || !res.ok || res.lenses === undefined) return []
  // None read is not kept: a catalog the bridge could not find is looked for again on the next prompt that needs it.
  if (res.lenses.length > 0) await update($, lensesAtom, () => res.lenses as unknown as GemworksJson)
  return res.lenses
}

/**
 * The work items of this session whose critique is due and that the model was not told of yet: the brief for each,
 * told once (core/critique.ts). A flow with no lenses has nothing to run.
 */
export async function critiqueContext($: EngineInterface): Promise<string[]> {
  const me = await $.session.id().catch(() => '')
  const sessions = ((await read($, projectSessionsAtom)) as unknown as SessionSummary[] | null) ?? []
  const flows = await coachFlows($)
  const told = ((await read($, critiqueToldAtom)) as string[] | null) ?? []
  const due = (await workItems($)).filter((i) => i.session === me && !told.includes(i.id)).filter((i) => {
    const flow = flows.find((f) => f.name === i.flow)
    return flow !== undefined && critiqueDue(i, flow, findingsOf(sessions, i.id) !== undefined)
  })
  if (due.length === 0) { if (((await read($, critiqueHeldAtom)) ?? []).length > 0) await update($, critiqueHeldAtom, () => []); return [] }
  // Switched off: nothing runs, and each item is recorded as not critiqued (its sheet says so; it owes nothing for it).
  if (!(await readSettings($)).critique.enabled) {
    const at = await nowIso($)
    await appendOwn($, (so) => due.map((i) => unreviewedEvent(i, at, currentTurn(so))))
    await loadProjectSessions($)
    signoffAfter($, due.map((i) => i.id))
    return []
  }
  // The day's limit spent: nothing starts until a later day; the band says so. A critique under way runs to its end.
  if (spentSince(sessions, await dayStart($)) >= CRITIQUE_DAILY) { await update($, critiqueHeldAtom, () => due.map((i) => i.id)); return [] }
  if (((await read($, critiqueHeldAtom)) ?? []).length > 0) await update($, critiqueHeldAtom, () => [])
  const lenses = await lensesKept($)
  const out: string[] = []
  const briefed: string[] = []
  const none: WorkItem[] = []
  for (const i of due) {
    // An item made from a finding: the lenses that raised it look again, first at whether it is gone.
    const parent = i.parent !== undefined ? findingsOf(sessions, i.parent) : undefined
    const finding = parent?.findings.find((f) => f.id === i.finding)
    const all = lensesFor(lenses, i.flow)
    const raised = finding !== undefined ? all.filter((l) => finding.lenses.includes(l.name)) : []
    const mine = raised.length > 0 ? raised : all
    if (mine.length > 0) { out.push(critiqueBrief(i, mine, finding !== undefined && i.parent !== undefined ? { parent: i.parent, finding } : undefined)); briefed.push(i.id) }
    // The person took every lens of the flow out: nothing to run, and the step is met rather than left owed.
    else if (lenses.length > 0) none.push(i)
  }
  if (none.length > 0) {
    const at = await nowIso($)
    await appendOwn($, (so) => none.flatMap((i) => { const flow = flows.find((f) => f.name === i.flow); const met = flow !== undefined ? critiqueMet(i, flow, at, currentTurn(so)) : undefined; return met !== undefined ? [met] : [] }))
    await loadProjectSessions($)
    signoffAfter($, none.map((i) => i.id))
  }
  // Told only of what went out: with no lenses read (the bridge did not answer), it is told on a later prompt.
  if (briefed.length > 0) await update($, critiqueToldAtom, () => [...told, ...briefed])
  return out
}

/** The findings tool: a work item's critique handed back, into this session's log; its sign-off sheet lists them. */
export async function recordFindings($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  if ((event as { agentId?: string }).agentId !== undefined) return { result: 'Not recorded: the main conversation hands the critique back, once its lenses are merged and checked.' }
  if ((await read($, sessionsDirAtom)) === null) return { result: 'Nothing recorded: this project has no shared session record yet (gemworks has not read the repository).' }
  const flows = await coachFlows($)
  const items = await workItems($)
  const at = await nowIso($)
  let read_: ReturnType<typeof readFindings> = { errors: [] }
  await appendOwn($, (so) => {
    read_ = readFindings(toolArgs(event as Record<string, unknown>), items, flows, at, currentTurn(so))
    const handed = read_.event
    if (handed === undefined) return []
    // Nothing that holds: nothing to triage, and the critique step is met at once.
    const item = items.find((i) => i.id === handed.item), flow = flows.find((f) => f.name === item?.flow)
    const met = handed.findings.length === 0 && item !== undefined && flow !== undefined ? critiqueMet(item, flow, at, currentTurn(so)) : undefined
    return [handed, ...(met !== undefined ? [met] : [])]
  })
  const e = read_.event
  if (e === undefined) return { result: `Nothing recorded: ${read_.errors.join('; ')}.` }
  await loadProjectSessions($)
  signoffAfter($, [e.item])
  // How many lenses ran, against what the size the model measured asks for: said back, never refused.
  const runs = (((await read($, critiqueRunsAtom)) ?? {}) as Record<string, number>)[e.item] ?? 0
  await update($, critiqueRunsAtom, (was) => Object.fromEntries(Object.entries((was ?? {}) as Record<string, number>).filter(([k]) => k !== e.item)) as unknown as GemworksJson)
  const item = items.find((i) => i.id === e.item)
  const total = item !== undefined ? lensesFor(await lensesKept($), item.flow).length : 0
  const want = e.size !== undefined && item?.parent === undefined ? lensesForSize(e.size, total) : undefined
  const runNote = runs === 0 ? ` No subagent described \`critique #${e.item} …\` ran, so its cost was not counted against the daily limit.`
    : want !== undefined && (runs < want.least || runs > want.most) ? ` Size ${e.size} runs ${want.least === want.most ? want.least : `${want.least}–${want.most}`} of the ${total} lenses; ${runs} ran.` : ''
  if (e.findings.length === 0) return { result: `Recorded: the lenses found nothing that holds for #${e.item}; its critique step is met.${runNote}` }
  const count = (s: string): number => e.findings.filter((f) => f.severity === s).length
  return { result: `Recorded ${e.findings.length} findings for #${e.item} (must ${count('must')}, should ${count('should')}, taste ${count('taste')}); the person triages them on the board (the status band says how many wait).${read_.errors.length > 0 ? ` Left out: ${read_.errors.join('; ')}.` : ''}${runNote}` }
}

type Els = { Box: any; Text: any; Button: any; Svg?: any }
type Row<K extends BoardRow['kind']> = Extract<BoardRow, { kind: K }>

/** Where the block stands in from the item's row, in cells. */
const INDENT = 2
/** The block's bar down its left edge where the surface draws pictures: amber, as sketch A has it. */
const BAR = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2000" viewBox="0 0 2 2000" preserveAspectRatio="none"><line x1="1" y1="0" x2="1" y2="2000" stroke="#c08a1e" stroke-opacity="0.7" stroke-width="2"/></svg>'

/** A finding: its title whole and wrapped (its press opens why, where and fix under it), its lenses' column, the three words at the top of the row. */
function drawFinding($: EngineInterface, els: Els, f: FindingLine, pictures: boolean): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={f.key} gap={2} alignItems="flex-start" {...(pictures ? { marginTop: 'xs' } : {})}>
      <Box flexGrow={1} flexShrink={1} minWidth={0} flexDirection="column">
        <Button key={f.toggle.key} plain label={f.toggle.label} onPress={press($, f.toggle.action)}><Text wrap="wrap">{`${f.detail !== undefined ? '▾' : '▸'} ${f.title}`}</Text></Button>
        {(f.detail ?? []).map((line, n) => <Text key={`${f.key}-detail-${n}`} dimColor wrap="wrap">{`  ${line}`}</Text>)}
      </Box>
      <Box width={f.lensWidth} flexShrink={0} overflow="hidden"><Text dimColor wrap="truncate-end">{f.lenses}</Text></Box>
      <Box flexShrink={0}>
        {f.options.map((o) => (
          <Box key={`${o.press.key}-cell`} width={o.width} flexShrink={0} justifyContent="center">
            <Button key={o.press.key} plain label={o.press.label} onPress={press($, o.press.action)}>
              {o.on
                ? <Text weight="semibold" color="inverseText" backgroundColor="text">{` ${o.press.label} `}</Text>
                : <Text dimColor>{` ${o.press.label} `}</Text>}
            </Button>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

/**
 * The critique's block under its item, apart from the rows above and below it by a line each and, where the surface
 * draws pictures, by an amber bar down its left edge: its line (how many, each severity in its colour, the presses at
 * the right end); unfolded, each severity's heading and its findings, then 确定 at the right end.
 */
export function drawCritique($: EngineInterface, els: Els, row: Row<'critique'>): unknown {
  const { Box, Text, Button, Svg } = els
  const pictures = Svg !== undefined
  return (
    <Box key={row.key} flexDirection="column" marginLeft={INDENT} marginTop={1} marginBottom={1} paddingLeft={pictures ? 2 : 1} paddingRight={1}>
      {pictures && (
        <Box key={`${row.key}-bar`} position="absolute" top={0} bottom={0} left={0} overflow="hidden">
          <Svg source={BAR} alt="│" width={2} height={2000} />
        </Box>
      )}
      <Box gap={2} alignItems="center">
        <Text>{row.text}</Text>
        <Box gap={2} flexShrink={1} minWidth={0}>
          {row.counts.map((c) => <Text key={`${row.key}-${c.word}`} {...toneProps(c.tone)} wrap="truncate-end">{`${c.word} ${c.n}`}</Text>)}
        </Box>
        <Box flexGrow={1} />
        <Box flexShrink={0} gap={1}>
          {row.actions.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={press($, b.action)} />)}
        </Box>
      </Box>
      {row.groups.map((g) => (
        <Box key={g.key} flexDirection="column" marginTop={1}>
          <Button key={g.fold.key} plain label={g.text} onPress={press($, g.fold.action)}><Text {...toneProps(g.tone)}>{`${g.fold.label} ${g.text}`}</Text></Button>
          {g.findings.map((f) => drawFinding($, els, f, pictures))}
        </Box>
      ))}
      {row.confirm !== undefined && (
        <Box key={`${row.key}-confirm-row`} marginTop={1} justifyContent="flex-end">
          <Button key={row.confirm.key} label={row.confirm.label} variant="primary" onPress={press($, row.confirm.action)} />
        </Box>
      )}
    </Box>
  )
}
