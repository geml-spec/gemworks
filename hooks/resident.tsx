// The bridge held open: one Node for the session (`gemworks hook --serve`), its requests a line each, one at a time.
// A request it cannot take is 'unsent', and the caller starts a process of its own for it, as every request once did:
// one made while another is with the child (a tool call's check never waits behind a board that asks gh), or one the
// engine will not send. One sent and not answered in time is 'lost', and is not sent again (it may have acted). An open or a send
// the engine refuses or a child lost, three in a row, and this load stops trying: the plugin never stops on its own failure.
import type { EngineInterface } from 'claude-code'
import { encodeServed, servedAnswer } from '../dist/shell/protocol.js'
import type { BridgeRequest, BridgeResponse } from '../dist/shell/protocol.js'

type Child = Awaited<ReturnType<EngineInterface['process']['open']>>['token']

/** The child held now: what it was started as (the Node, the bundle, the root), its token, and what it wrote past its last answer. */
let held: { key: string; token: Child; pending: string } | undefined
/** Given up for this load: opens or sends refused, or children ending, GIVE_UP_AFTER times in a row. */
let off = false
/** Opens refused, sends refused and children lost, in a row; an answer sets it back. */
let lost = 0
let seq = 0
/** A request is with the child: it answers one at a time, and its output is read by that request alone. */
let busy = false

const GIVE_UP_AFTER = 3
const TIMEOUT = Symbol('timeout')

/**
 * A fresh load (session.start) starts again: its children are new, and what an earlier one held or gave up on is not
 * this one's. A token works only in the load that opened it, and that load's children ended with it: none is closed.
 */
export function resetHeld(): void {
  held = undefined
  off = false
  lost = 0
  busy = false
}

/** `request` through the held bridge started as `argv` in `cwd`, answered within `timeoutMs`; 'unsent' when it is busy or given up. */
export async function askHeld($: EngineInterface, argv: readonly string[], cwd: string, request: BridgeRequest, timeoutMs: number): Promise<BridgeResponse | 'unsent' | 'lost'> {
  if (off || busy) return 'unsent'
  busy = true
  try {
    return await one($, argv, cwd, request, timeoutMs)
  } finally {
    busy = false
  }
}

async function one($: EngineInterface, argv: readonly string[], cwd: string, request: BridgeRequest, timeoutMs: number): Promise<BridgeResponse | 'unsent' | 'lost'> {
  const deadline = (await $.clock.now()) + timeoutMs
  const key = JSON.stringify([...argv, cwd])
  if (held !== undefined && held.key !== key) await drop($)
  if (held === undefined) {
    try {
      const { token } = await $.process.open({ argv: [...argv], cwd })
      held = { key, token, pending: '' }
    } catch (err) {
      // An engine from before held children has no such call (a TypeError where it is made): never asked again.
      // Refused, or a Node that is gone (the start finds another): asked again by the next request, three times at most.
      if (err instanceof TypeError || (lost += 1) >= GIVE_UP_AFTER) off = true
      return 'unsent'
    }
  }
  const child = held
  const n = (seq += 1)
  try {
    await $.process.send({ token: child.token, text: encodeServed(request, n) })
  } catch {
    // Not taken: refused, or the child is gone. Nothing was asked of it.
    await drop($)
    if ((lost += 1) >= GIVE_UP_AFTER) off = true
    return 'unsent'
  }
  for (;;) {
    const nl = child.pending.indexOf('\n')
    if (nl >= 0) {
      const line = child.pending.slice(0, nl).trim()
      child.pending = child.pending.slice(nl + 1)
      const res = servedAnswer(line, n)
      if (res !== undefined) { lost = 0; return res }
      continue
    }
    const left = deadline - (await $.clock.now())
    let piece: Awaited<ReturnType<EngineInterface['process']['read']>> | typeof TIMEOUT
    try {
      // A read that loses the race ends when the child is let go below; its rejection is the race's, handled.
      piece = left <= 0 ? TIMEOUT : await Promise.race([$.process.read({ token: child.token }), $.clock.sleep(left).then((): typeof TIMEOUT => TIMEOUT)])
    } catch {
      piece = TIMEOUT
    }
    if (piece === TIMEOUT || 'exit' in piece) {
      // No answer in time, or the child ended: the read still waiting ends with it, and the next request starts another.
      await drop($)
      if ((lost += 1) >= GIVE_UP_AFTER) off = true
      return 'lost'
    }
    if ('text' in piece && piece.stream === 'stdout') child.pending += piece.text
  }
}

/** Let the held child go, and its tree with it. */
async function drop($: EngineInterface): Promise<void> {
  const was = held
  held = undefined
  if (was !== undefined) await $.process.close({ token: was.token }).catch(() => undefined)
}
