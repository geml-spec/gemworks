// One row of the board as it is drawn: a tab's rows in their groups, a tool's line, the flow's chart, and drawRow over
// every kind of row the pure modules make (shell/board.ts). Split from register.tsx, the plugin module, which keeps the
// drawing it shares with the header and the dialogs and exports it for this: each file the plugin ships stays under the
// 256 KiB Anthropic's plugin directory reads whole. register.tsx calls drawRows and drawRow when it draws a tab.
import type { EngineInterface } from 'claude-code'
import { stripText } from '../dist/shell/coach.js'
import { BRAND_RED, cellWidth, toneProps, truncate } from '../dist/shell/band.js'
import { inputAction } from '../dist/shell/board.js'
import type { BoardRow, FlowEdgeRow, Glyph } from '../dist/shell/board.js'
import { act } from './act.tsx'
import { drawHeading, drawJudges, drawPractice, drawPracticeBlock, drawPresses, drawStep } from './manual.tsx'
import { drawCritique } from './critique.tsx'
import { reasonOf, press, type Els, drawLink, drawIcon, drawGlyph, iconButton, RULE, HEADING, CELL_MARK, CELL_TONE, SHADE, SELECTED, hairline } from './register.tsx'

/** One row as drawRow draws it; a row that cannot be drawn says so in its place. */
function safeRow($: EngineInterface, els: Els, row: BoardRow, i: number, toolWidth?: number): unknown {
  try {
    return drawRow($, els, row, i, toolWidth)
  } catch (err) {
    return <els.Text key={`row-failed-${i}-${'key' in row ? String(row.key) : row.kind}`} color="error">{`gemworks：${reasonOf(err)}`}</els.Text>
  }
}

/**
 * The rows in the prototype's grouping: a run of work items sits in one rounded box, a rule between them; any other
 * row as it is. Only where the surface draws pictures; the terminal's rows stand alone.
 */
export function drawRows($: EngineInterface, els: Els, rows: BoardRow[], columns: number): unknown[] {
  // One name column for every tool on the tab: the uses line up across the groups, and across a menu opened between rows.
  const tools = rows.filter((r): r is Extract<BoardRow, { kind: 'tool' }> => r.kind === 'tool')
  const toolWidth = tools.length === 0 ? 0 : Math.min(Math.max(...tools.map((x) => cellWidth(x.name))) + 2, Math.floor(columns * 0.45))
  if (els.Svg === undefined) return rows.map((r, i) => safeRow($, els, r, i, toolWidth))
  const { Box, Text } = els
  const out: unknown[] = []
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] as BoardRow
    if (r.kind === 'tool') {
      const run: Extract<BoardRow, { kind: 'tool' }>[] = []
      while (i < rows.length && (rows[i] as BoardRow).kind === 'tool') run.push(rows[i++] as Extract<BoardRow, { kind: 'tool' }>)
      i--
      out.push(<Box key={`tools-${r.key}`} flexDirection="column">{run.map((x) => drawTool($, els, x, toolWidth))}</Box>)
      continue
    }
    if (r.kind === 'turn' || r.kind === 'menu') {
      const run: Extract<BoardRow, { kind: 'turn' | 'menu' | 'prose' }>[] = []
      while (i < rows.length && ((rows[i] as BoardRow).kind === 'turn' || (rows[i] as BoardRow).kind === 'menu' || (rows[i] as BoardRow).kind === 'prose')) run.push(rows[i++] as Extract<BoardRow, { kind: 'turn' | 'menu' | 'prose' }>)
      i--
      out.push(
        <Box key={`turns-${r.key}`} flexDirection="column">
          {run.map((x, n) => safeRow($, els, x, n))}
        </Box>,
      )
      continue
    }
    // A step of the flow tab's manual takes its practices and their menus into its block (manual.tsx).
    if (r.kind === 'step') {
      const inner: BoardRow[] = []
      while (i + 1 < rows.length && ['practice', 'menu'].includes((rows[i + 1] as BoardRow).kind)) inner.push(rows[++i] as BoardRow)
      out.push(drawStep($, els, r, inner, (x, n) => safeRow($, els, x, n)))
      continue
    }
    // Practices under no step (通用化做法, after its heading): a block of their own, as a step's are in its block.
    if (r.kind === 'practice') {
      const inner: BoardRow[] = [r]
      while (i + 1 < rows.length && ['practice', 'menu'].includes((rows[i + 1] as BoardRow).kind)) inner.push(rows[++i] as BoardRow)
      out.push(drawPracticeBlock($, els, r.key, inner, (x, n) => safeRow($, els, x, n)))
      continue
    }
    if (r.kind !== 'entry') { out.push(safeRow($, els, r, i)); continue }
    const run: Extract<BoardRow, { kind: 'entry' }>[] = []
    while (i < rows.length && (rows[i] as BoardRow).kind === 'entry') run.push(rows[i++] as Extract<BoardRow, { kind: 'entry' }>)
    i--
    out.push(
      <Box key={`list-${r.key}`} flexDirection="column" borderStyle="round" borderColor={RULE} paddingX={1}>
        {run.flatMap((x, n) => n === 0 ? [safeRow($, els, x, n)] : [hairline(els, `sep-${x.key}`), safeRow($, els, x, n)])}
      </Box>,
    )
  }
  return out
}

/**
 * A tool's row where the surface draws pictures: the name as words in a column of the run's width (a press laid
 * over it when it opens a menu), so every name starts at the same edge and the uses line up after them.
 */
function drawTool($: EngineInterface, els: Els, row: Extract<BoardRow, { kind: 'tool' }>, width: number): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={row.key} gap={2} paddingX={1} hover={{ backgroundColor: SHADE }}>
      <Box width={width} flexShrink={0} overflow="hidden">
        {row.action !== undefined
          ? <Button key={`open-${row.key}`} plain onPress={press($, row.action)}><Text {...toneProps(row.tone)}>{row.name}</Text></Button>
          : <Text {...toneProps(row.tone)} wrap="truncate-end">{row.name}</Text>}
      </Box>
      <Text dimColor wrap="truncate-end">{row.use}</Text>
      {row.guess !== '' && <Text {...toneProps('warning')}>{row.guess}</Text>}
      <Box flexGrow={1} />
      <Text {...toneProps(row.tone === 'normal' ? 'dim' : row.tone)}>{row.count}</Text>
    </Box>
  )
}

export function drawRow($: EngineInterface, els: Els, row: BoardRow, i: number, toolWidth?: number): unknown {
  const { Box, Text, Button, Link, Input } = els
  switch (row.kind) {
    case 'section': return row.tucked === true ? drawHeading($, els, row, i) : (
      <Box key={row.key} gap={1} marginTop={i > 0 ? 1 : 0} {...(row.actions !== undefined ? { flexWrap: 'wrap' as const } : {})}>
        {els.Svg !== undefined ? <Text color={HEADING} weight="semibold">{row.text}</Text> : <Text dimColor weight="semibold">{row.text}</Text>}
        {row.count !== undefined && <Text dimColor>{String(row.count)}</Text>}
        {row.note !== undefined && <Text dimColor>{row.note}</Text>}
        {(row.fold !== undefined || row.actions !== undefined) && <Box flexGrow={1} />}
        {(row.actions ?? []).map((b) => <Button key={b.key} plain label={b.label} onPress={press($, b.action)} />)}
        {row.fold !== undefined && <Button key={row.fold.key} plain label={row.fold.label} onPress={press($, row.fold.action)} />}
      </Box>
    )
    case 'judges': return drawJudges(els, row, i)
    case 'presses': return drawPresses($, els, row)
    case 'critique': return drawCritique($, els, row)
    case 'card': return (
      <Box key={row.key} flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
        <Box gap={1}>
          {drawIcon(els, row.icon)}
          {/* Its words in a box that never shrinks, the title wrapping instead: To decide went onto two lines beside a long
              title, and a title made to give up more room (flexShrink) did not hold it on the desktop. */}
          {row.verb !== '' && <Box flexShrink={0}><Text dimColor>{row.verb}</Text></Box>}
          <Box flexShrink={1} minWidth={0}><Text weight="semibold" wrap="wrap">{row.title}</Text></Box>
          {row.tag !== undefined && row.tag !== '' && <Text dimColor>{row.tag}</Text>}
        </Box>
        {row.detail.map((d, n) => <Text key={`d${n}`} dimColor wrap="truncate-end">{d}</Text>)}
        {row.actions.length > 0 && (
          <Box gap={1}>
            {row.actions.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={press($, b.action)} />)}
          </Box>
        )}
      </Box>
    )
    case 'entry': return row.detail === undefined ? (
      <Box key={row.key} gap={2} paddingX={els.Svg !== undefined ? 0 : 1}>
        {row.action !== undefined
          ? <Button key={`go-${row.key}`} plain label={row.title} onPress={press($, row.action)} />
          : <Text {...toneProps(row.tone)} wrap="truncate-end">{row.title}</Text>}
        {/* The tag in the box that pushes it right, which never shrinks: a long title once squeezed 11 月 12 日 into a column. */}
        <Box flexGrow={1} flexShrink={0} justifyContent="flex-end">{row.tag !== '' && <Text dimColor>{row.tag}</Text>}</Box>
        {row.link !== undefined && drawLink(els, `open-${row.key}`, row.link.href, row.link.label)}
        {row.extra !== undefined && <Button key={row.extra.key} plain dimColor label={row.extra.label} onPress={press($, row.extra.action)} />}
        {row.open !== undefined && (els.Svg !== undefined ? <Box flexShrink={0} alignItems="center">{drawGlyph(els, row.open ? 'unfold' : 'fold', 'dim', 15)}</Box> : <Text dimColor>{row.open ? '▾' : '▸'}</Text>)}
      </Box>
    ) : (
      // Two lines: the name and its tags, then where it is and what it has; the whole row takes the press.
      <Box key={row.key} flexDirection="column" paddingX={1} {...(row.current === true && els.Svg !== undefined ? { backgroundColor: SELECTED } : row.action !== undefined ? { hover: { backgroundColor: SHADE } } : {})}>
        <Box gap={2}>
          {row.action !== undefined
            ? <Button key={`go-${row.key}`} plain onPress={press($, row.action)}><Text {...toneProps(row.tone)} {...(row.current === true ? { weight: 'semibold' as const } : {})}>{row.title}</Text></Button>
            : <Text {...toneProps(row.tone)} {...(row.current === true ? { weight: 'semibold' as const } : {})} wrap="truncate-end">{row.title}</Text>}
          <Box flexGrow={1} flexShrink={0} justifyContent="flex-end">{row.tag !== '' && <Text dimColor>{row.tag}</Text>}</Box>
          {row.link !== undefined && drawLink(els, `open-${row.key}`, row.link.href, row.link.label)}
        </Box>
        {row.action !== undefined
          ? <Button key={`go-2-${row.key}`} plain dimColor label={row.detail} onPress={press($, row.action)} />
          : <Text dimColor wrap="truncate-end">{row.detail}</Text>}
      </Box>
    )
    // The dialogs' parts, as the 2026-10-13 dialogs draw them (BoardRow says what each is).
    case 'label': return (
      <Box key={row.key} marginTop={i > 0 ? 1 : 0}>
        <Text dimColor size="caption" weight="semibold">{row.text}</Text>
      </Box>
    )
    case 'check':
    case 'radio': {
      const on = row.on
      if (els.Svg === undefined) {
        const mark = row.kind === 'check' ? (on ? '[x]' : '[ ]') : (on ? '(•)' : '( )')
        return (
          <Box key={`${row.key}-row`} flexDirection="column">
            <Button key={row.key} plain label={`${mark} ${row.label}`} onPress={press($, row.action)} />
            {row.note !== undefined && <Text dimColor>{`    ${row.note}`}</Text>}
          </Box>
        )
      }
      // The mark takes the press laid over it and the words are a button of the same press; the note under them wraps.
      const glyph: Glyph = row.kind === 'check' ? (on ? 'boxon' : 'box') : (on ? 'radioon' : 'radio')
      return (
        <Box key={`${row.key}-row`} gap={1} alignItems="flex-start" hover={{ backgroundColor: SHADE }}>
          {iconButton($, els, { key: `${row.key}-mark`, label: row.label, action: row.action }, glyph, { tone: on ? 'active' : 'dim', from: 'left', size: 16, tip: false })}
          <Box flexDirection="column" flexGrow={1} minWidth={0}>
            <Button key={row.key} plain label={row.label} onPress={press($, row.action)} />
            {/* The note as words that wrap: a long one in a button might be cut at the pane's edge. */}
            {row.note !== undefined && <Text dimColor size="footnote" wrap="wrap">{row.note}</Text>}
          </Box>
        </Box>
      )
    }
    case 'select': {
      const { Select } = els
      const pick = (value: string): void => { const a = row.actions[value]; if (a !== undefined) void act($, a).catch((err: unknown) => $.ui.toast(`gemworks：${reasonOf(err)}`)) }
      if (Select === undefined) return (
        <Box key={row.key} gap={1} flexWrap="wrap">
          {row.options.map((o) => <Button key={`${row.key}-${o.value}`} label={o.label} {...(o.value === row.value ? { variant: 'primary' } : {})} onPress={() => pick(o.value)} />)}
        </Box>
      )
      return <Select key={row.key} label={row.label} options={row.options} value={row.value} onSelect={(value: string) => pick(value)} />
    }
    case 'facts': return (
      <Box key={row.key} flexDirection="column">
        {row.rows.map(([name, value], n) => (
          <Box key={`${row.key}-${n}`} gap={2}>
            <Box width={Math.max(...row.rows.map(([k]) => cellWidth(k))) + 1} flexShrink={0}><Text dimColor>{name}</Text></Box>
            <Text>{value}</Text>
          </Box>
        ))}
      </Box>
    )
    case 'panel': return (
      <Box key={row.key} gap={1} borderStyle="round" {...(els.Svg !== undefined ? { borderColor: RULE, backgroundColor: SHADE } : { borderDimColor: true })} paddingX={1} alignItems="center">
        <Box flexDirection="column" flexGrow={1} minWidth={0}>
          {row.lines.map((l, n) => <Text key={`${row.key}-${n}`} {...toneProps(l.tone)} {...(l.bold === true ? { weight: 'semibold' as const } : {})} wrap="wrap">{l.text}</Text>)}
        </Box>
        {row.action !== undefined && <Button key={row.action.key} label={row.action.label} onPress={press($, row.action.action)} />}
      </Box>
    )
    case 'linkrow': return (
      <Box key={row.key} gap={3} flexWrap="wrap">
        {row.items.map((x, n) => drawLink(els, `${row.key}-${n}`, x.href, x.label))}
      </Box>
    )
    case 'rule': return hairline(els, row.key)
    case 'text': return <Text key={`r${i}`} {...toneProps(row.tone)}>{row.text}</Text>
    case 'button': return <Button key={row.key} plain label={row.label} {...(row.primary ? { variant: 'primary' } : {})} onPress={press($, row.action)} />
    case 'buttons': return (
      <Box key={`b${i}`} gap={row.tight === true ? 1 : 2}>
        {row.end === true && <Box flexGrow={1} />}
        {row.items.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={press($, b.action)} />)}
      </Box>
    )
    case 'link': return Link !== undefined ? <Link key={row.key} href={row.href} label={row.label} /> : <Text key={row.key} dimColor>{row.label}: {row.href}</Text>
    case 'links': {
      const items = row.items.map((x) => x.href !== undefined
        ? drawLink(els, x.key, x.href, x.label)
        : x.action !== undefined ? <Button key={x.key} plain label={x.label} onPress={press($, x.action)} /> : null)
      return els.Svg !== undefined
        ? <Box key={row.key} flexDirection="column" borderStyle="round" borderColor={RULE} marginLeft={2} paddingX={1}>{items}</Box>
        : <Box key={row.key} gap={2} paddingX={1}>{items}</Box>
    }
    // A search is read as typed; any other field when submitted.
    case 'input': {
      const run = (value: string): void => { const a = inputAction(row.field, value, row.target); if (a !== undefined) void act($, a).catch((err: unknown) => $.ui.toast(`gemworks：${reasonOf(err)}`)) }
      if (Input === undefined) return <Text key={row.key} dimColor>{row.placeholder}</Text>
      return row.field === 'tool-search'
        ? <Input key={row.key} placeholder={row.placeholder} {...(row.value !== undefined ? { value: row.value } : {})} onInput={(value: string) => run(value)} onSubmit={run} />
        : <Input key={row.key} placeholder={row.placeholder} {...(row.value !== undefined ? { value: row.value } : {})} onSubmit={run} />
    }
    // A tool in one line: its name as the press that opens its menu, its use, what it looks like, how often it ran.
    // The name in the tab's one name column (drawRows measures it), so the uses start at the same edge in every group.
    // A work item on the way: its flow's word, its name and the arrow to its flow; its steps as cells (one line of marks
    // where no pictures are drawn); what it needs or what comes next, and the presses that are the person's.
    case 'work': return (
      <Box key={row.key} flexDirection="column" paddingX={1} {...(els.Svg !== undefined ? { marginTop: 'xs' } : {})}>
        <Box gap={1}>
          {row.tag !== '' && <Text {...toneProps(row.flow === 'bugfix' ? 'error' : row.flow === 'design' ? 'warning' : 'success')}>{els.Svg !== undefined ? row.tag : `[${row.tag}]`}</Text>}
          <Box flexShrink={1} minWidth={0}>{row.open !== undefined ? <Button key={row.open.key} plain label={row.title} onPress={press($, row.open.action)} /> : <Text wrap="truncate-end">{row.title}</Text>}</Box>
          <Box flexGrow={1} />
          {row.made !== undefined && <Button key={row.made.key} plain dimColor label={row.made.label} onPress={press($, row.made.action)} />}
          {els.Svg !== undefined ? iconButton($, els, row.go, 'go', { from: 'right', size: 15 }) : <Button key={row.go.key} plain label="›" onPress={press($, row.go.action)} />}
        </Box>
        {row.cells.length > 0 && (els.Svg !== undefined
          ? <Box gap={1}>{row.cells.map((c, n) => <Text key={`c${n}`} {...CELL_TONE[c.cell]}>{`${CELL_MARK[c.cell]}${c.title}`}</Text>)}</Box>
          : <Text dimColor wrap="truncate-end">{stripText(row.cells)}</Text>)}
        {(row.detail !== '' || row.actions.length > 0) && (
          <Box gap={1}>
            <Box flexShrink={1} minWidth={0}><Text dimColor wrap="truncate-end">{row.detail}</Text></Box>
            <Box flexGrow={1} />
            {row.actions.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={press($, b.action)} />)}
          </Box>
        )}
      </Box>
    )
    // The flow tab's manual (manual.tsx): a step alone where its practices are drawn on their own (the terminal).
    case 'step': return drawStep($, els, row, [], (x, n) => safeRow($, els, x, n))
    case 'practice': return drawPractice($, els, row, 2)
    case 'tool': return (
      <Box key={row.key} gap={2} paddingX={1}>
        <Box {...(toolWidth !== undefined && toolWidth > 0 ? { width: toolWidth } : {})} flexShrink={0} overflow="hidden">
          {row.action !== undefined ? <Button key={`open-${row.key}`} plain label={row.name} onPress={press($, row.action)} /> : <Text {...toneProps(row.tone)} wrap="truncate-end">{row.name}</Text>}
        </Box>
        {row.use !== '' && <Text dimColor>{row.use}</Text>}
        {row.guess !== '' &&<Text {...toneProps('warning')}>{row.guess}</Text>}
        <Box flexGrow={1} />
        <Text {...toneProps(row.tone === 'normal' ? 'dim' : row.tone)}>{row.count}</Text>
      </Box>
    )
    // The flow picture: the parser's drawing where the surface draws pictures, the boxes and ways out in elements elsewhere.
    case 'flow': return els.Svg !== undefined && row.svg !== '' ? <els.Svg key={row.key} source={row.svg} alt="flow" /> : drawFlow($, els, row)
    case 'image': return els.Svg !== undefined
      ? <els.Svg key={row.key} source={row.svg} alt={row.alt} {...(row.width !== undefined ? { width: row.width } : {})} />
      : <Text key={row.key} weight="semibold">{row.alt}</Text>
    // A work item's way through its flow, in one line: the passed states ticked, the current one in the accent.
    case 'steps': return (
      <Box key={row.key} gap={1} flexWrap="wrap">
        {row.steps.map((s, n) => <Text key={`s${n}`} {...(s.current ? { color: BRAND_RED, weight: 'semibold' as const } : s.passed ? {} : { dimColor: true })}>{`${n > 0 ? '→ ' : ''}${s.title}${s.passed ? ' ✓' : ''}`}</Text>)}
      </Box>
    )
    case 'heading': return (
      <Box key={row.key} gap={1}>
        <Text weight="semibold">{row.text}</Text>
        {row.sub !== '' && <Text dimColor>{row.sub}</Text>}
        {row.action !== undefined && <Box flexGrow={1} />}
        {row.action !== undefined && <Button key={row.action.key} plain label={row.action.label} onPress={press($, row.action.action)} />}
      </Box>
    )
    // Something that happened, in one line: its time, its kind, what, why, which turn; its evidence under it when shown.
    case 'event': return (
      <Box key={row.key} flexDirection="column">
        <Box gap={1}>
          {drawGlyph(els, row.glyph, row.tone === 'normal' ? 'dim' : row.tone, 14)}
          <Text dimColor>{row.at}</Text>
          <Text {...toneProps(row.tone === 'normal' ? 'dim' : row.tone)}>{row.label}</Text>
          <Button key={`open-${row.key}`} plain label={row.text} onPress={press($, row.action)} />
          {row.why !== '' && <Text dimColor wrap="truncate-end">{row.why}</Text>}
          {row.turn !== '' && <Text dimColor wrap="truncate-end">{row.turn}</Text>}
        </Box>
        {row.open && row.detail.map((d, n) => <Text key={`d${n}`} dimColor wrap="truncate-end">{`      ${d}`}</Text>)}
      </Box>
    )
    // A prompt in one line: a triangle saying whether it is unfolded, its time, its first line, what its turn did; at its
    // right the scroll to it, where the conversation scrolls. The press on any of the first four unfolds it (the card of
    // what can be done to the turn, then the whole prompt and answer, come as rows under it). A folded row is twelve
    // nodes and two buttons: the desktop goes blank and takes no press once a tab draws thousands, so nothing else —
    // no per-row icons, no hover labels, no rule between rows — rides on it.
    case 'turn': {
      const icons = row.icons ?? []
      return els.Svg !== undefined ? (
        <Box key={row.key} gap={2} paddingX={1} {...(row.open || row.check === true ? { backgroundColor: SELECTED } : { hover: { backgroundColor: SHADE } })}>
          <Box flexGrow={1} minWidth={0} gap={2}>
            {row.check !== undefined
              ? (row.check !== null
                // The box takes the press itself: the row's words are its buttons, and a drawn box beside them would take none.
                ? iconButton($, els, { key: `pick-${row.key}`, label: row.checkLabel ?? '', action: row.action }, row.check ? 'boxon' : 'box', { tone: row.check ? 'active' : 'dim', from: 'left', size: 15, tip: false })
                : <Box flexShrink={0} alignItems="center" width={2}><Text> </Text></Box>)
              : row.fold === true && <Box flexShrink={0} alignItems="center">{drawGlyph(els, row.open ? 'unfold' : 'fold', 'dim', 15)}</Box>}
            {/* Two cells over its words: a plain button pads its label, and 13:05 cut to 13… at five. */}
            <Box width={cellWidth(row.at) + 2} flexShrink={0}><Button key={`at-${row.key}`} plain dimColor label={row.at} onPress={press($, row.action)} /></Box>
            {/* Its time, its words and what it did take the press, each a button labelled with them: no box laid over the row, which
                costs the desktop elements it counts against its limit. */}
            <Box flexDirection="column" flexGrow={1} minWidth={0}>
              <Button key={`open-${row.key}`} plain label={row.text} onPress={press($, row.action)} />
              {row.did !== '' && <Button key={`open-2-${row.key}`} plain dimColor label={row.did} onPress={press($, row.action)} />}
            </Box>
          </Box>
          {icons.map((ic) => iconButton($, els, ic.button, ic.glyph, { size: 15 }))}
        </Box>
      ) : (
        <Box key={row.key} flexDirection="column">
          <Box gap={1}>
            {row.check !== undefined && (row.check !== null
              ? <Button key={`pick-${row.key}`} plain {...(row.check ? {} : { dimColor: true })} label={row.check ? '[x]' : '[ ]'} onPress={press($, row.action)} />
              : <Text>{'   '}</Text>)}
            <Text dimColor>{row.at}</Text>
            <Button key={`open-${row.key}`} plain label={row.text} onPress={press($, row.action)} />
            {row.fold === true && row.check === undefined && <Text dimColor>{row.open ? '▾' : '▸'}</Text>}
            {icons.length > 0 && <Box flexGrow={1} />}
            {icons.map((ic) => iconButton($, els, ic.button, ic.glyph))}
          </Box>
          {row.did !== '' && <Text dimColor wrap="truncate-end">{`      ${row.did}`}</Text>}
        </Box>
      )
    }
    // A sentence shown whole, its tag under it at the right; the whole of it takes the press.
    case 'note': {
      // Each line and the tag a button labelled with its words: no blank Button laid over them in a box, which costs the desktop
      // elements it counts against its limit (budget.ts).
      if (els.Svg !== undefined) return (
        <Box key={row.key} flexDirection="column" paddingX={1} hover={{ backgroundColor: SHADE }}>
          {row.lines.map((l, n) => <Button key={`go-${row.key}-${n}`} plain label={l} onPress={press($, row.action)} />)}
          <Box><Box flexGrow={1} /><Button key={`go-${row.key}-${row.lines.length}`} plain dimColor label={row.tag} onPress={press($, row.action)} /></Box>
        </Box>
      )
      return (
        <Box key={row.key} flexDirection="column" paddingX={1}>
          <Button key={`go-${row.key}`} plain label={row.lines[0] ?? ''} onPress={press($, row.action)} />
          {row.lines.slice(1).map((l, n) => <Text key={`l${n}`}>{l}</Text>)}
          <Text dimColor>{`  ${row.tag}`}</Text>
        </Box>
      )
    }
    case 'prose': return (
      <Box key={row.key} paddingX={1} marginLeft={els.Svg !== undefined ? 8 : 2} backgroundColor={els.Svg !== undefined ? SHADE : undefined}>
        {row.markdown === true && els.Markdown !== undefined ? <els.Markdown key={`md-${row.key}`} text={row.text} /> : <Text wrap="wrap">{row.text}</Text>}
      </Box>
    )
    // A row's menu: a small card under the row, the entry that destroys in the error colour, the one that closes dim.
    case 'menu': return els.Svg !== undefined ? (
      <Box key={row.key} flexDirection="column" borderStyle="round" borderColor={RULE} marginLeft={8} width={20} paddingX={1}>
        {row.items.map((b) => <Button key={b.key} plain onPress={press($, b.action)}><Text {...(b.tone === 'danger' ? { color: 'error' } : b.tone === 'quiet' ? { dimColor: true } : {})}>{b.label}</Text></Button>)}
      </Box>
    ) : (
      <Box key={row.key} gap={2}>
        {row.items.map((b) => <Button key={b.key} label={b.label} onPress={press($, b.action)} />)}
      </Box>
    )
  }
}

/**
 * The flow picture (spec §8.2) in the pane's own elements, on every surface:
 * each rank a row of state boxes (the current one in the accent, a final one
 * double-framed, the start marked, a badge for the items standing there),
 * and under it the ways out of its states, one line each — a way out a
 * person may take now is a numbered button, its number the hotkey; the
 * transition last taken is in the success colour; one that needs approval in
 * the warning colour; the rest dim, a machine-judged condition marked ✓ or ✗.
 */
function drawFlow($: EngineInterface, els: Els, row: Extract<BoardRow, { kind: 'flow' }>): unknown {
  const { Box, Text, Button } = els
  const arrow = (e: FlowEdgeRow): string => (e.kind === 'self' ? '↻' : e.kind === 'forward' ? '↓' : e.back ? '↩' : '↷')
  return (
    <Box key={row.key} flexDirection="column">
      {row.ranks.map((rank, r) => {
        const many = rank.length > 1
        return (
          <Box key={`rank${r}`} flexDirection="column">
            <Box gap={1} flexWrap="wrap">
              {rank.map((s) => (
                <Box key={s.id} borderStyle={s.final ? 'double' : 'round'} {...(s.current ? { borderColor: BRAND_RED } : { borderDimColor: true })} paddingX={1}>
                  <Text {...(s.current ? { color: BRAND_RED, weight: 'semibold' as const } : {})}>{`${s.initial ? '● ' : ''}${s.current ? '▶ ' : ''}${s.title}`}</Text>
                  {s.count > 0 && <Text dimColor>{` ${s.count}`}</Text>}
                </Box>
              ))}
            </Box>
            {rank.flatMap((s) => row.edges.filter((e) => e.from === s.id)).map((e) => {
              const mark = e.holds === true ? ' ✓' : e.holds === false ? ' ✗' : ''
              const label = `${arrow(e)} ${many ? `#${e.from} ` : ''}→ #${e.to}  ${e.text}${mark}`
              if (e.press !== undefined) return <Button key={`advance-${e.name}`} plain {...(e.press.n <= 9 ? { hotkey: String(e.press.n) } : {})} label={label} onPress={press($, e.press.action)} />
              return <Text key={`edge-${e.name}`} {...toneProps(e.taken ? 'success' : e.approval && e.holds !== false ? 'warning' : 'dim')}>{`    ${label}`}</Text>
            })}
          </Box>
        )
      })}
    </Box>
  )
}
