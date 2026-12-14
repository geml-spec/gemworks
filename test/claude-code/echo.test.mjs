// The desktop's echo of a board scroll (src/hosts/claude-code/echo.ts): which moves are taken for it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isEcho, ECHO_FROM_MS, ECHO_UNTIL_MS } from "../../dist/hosts/claude-code/echo.js";

const move = (over = {}) => ({ surface: "desktop", kind: "person", by: -1, at: 1_000_250, passed: 1_000_000, ...over });

test("a row or two back up, a drawing's time after a passed move, on the desktop, is the echo", () => {
  assert.equal(isEcho(move()), true);
  assert.equal(isEcho(move({ by: -2 })), true);
  assert.equal(isEcho(move({ at: 1_000_000 + ECHO_FROM_MS })), true);
  assert.equal(isEcho(move({ at: 1_000_000 + ECHO_UNTIL_MS })), true);
});

test("the wheel's own moves are not: down, a long way up, sooner than a drawing, long after, or with no move passed before", () => {
  assert.equal(isEcho(move({ by: 1 })), false);
  assert.equal(isEcho(move({ by: 0 })), false);
  assert.equal(isEcho(move({ by: -3 })), false, "the wheel going up in earnest");
  assert.equal(isEcho(move({ at: 1_000_040 })), false, "the next tick of the wheel");
  assert.equal(isEcho(move({ at: 1_000_000 + ECHO_UNTIL_MS + 1 })), false, "the person, later");
  assert.equal(isEcho(move({ passed: undefined })), false);
  assert.equal(isEcho(move({ by: Number.NaN })), false);
});

test("nor a plugin's scroll, nor a move on the terminal, where the engine's own moves do not ask again", () => {
  assert.equal(isEcho(move({ kind: "plugin" })), false);
  assert.equal(isEcho(move({ surface: "terminal" })), false);
});

test("the trace of 2026-12-14 replayed: after the wheel's seven moves down, one move back is taken and the walk to the top never starts", () => {
  // [ms, by] as the trace has them: the wheel down to row 25, then the desktop's own moves a quarter second apart.
  const trace = [[538, 1], [594, 1], [601, 4], [649, 3], [683, 5], [689, 5], [729, 6], [891, -1], [1395, -1], [1762, -1], [2090, -1]];
  let passed, offset = 0;
  const taken = [];
  for (const [at, by] of trace) {
    // A passed move is what makes the desktop answer with another: the echo taken, none follows.
    if (isEcho({ surface: "desktop", kind: "person", by, at, passed })) { taken.push(at); break; }
    passed = at; offset += by;
  }
  assert.deepEqual(taken, [891]);
  assert.equal(offset, 25, "where the wheel left it");
});
