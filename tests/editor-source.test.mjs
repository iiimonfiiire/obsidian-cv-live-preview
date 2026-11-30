import { test } from "node:test";
import assert from "node:assert/strict";
import { pickEditor } from "../src/editor-source.mjs";

const ed = (name) => ({ name });
const P = "CV.md";

test("skips a stale reading-mode tab listed first", () => {
  const reading = { path: P, mode: "preview", editor: ed("stale") };
  const editing = { path: P, mode: "source", editor: ed("fresh") };
  assert.equal(pickEditor([reading, editing], P, null).name, "fresh");
});

test("prefers the active editing tab", () => {
  const a = { path: P, mode: "source", editor: ed("a") };
  const b = { path: P, mode: "source", editor: ed("b") };
  assert.equal(pickEditor([a, b], P, b).name, "b");
});

test("ignores an active tab in reading mode", () => {
  const reading = { path: P, mode: "preview", editor: ed("stale") };
  const editing = { path: P, mode: "source", editor: ed("fresh") };
  assert.equal(pickEditor([reading, editing], P, reading).name, "fresh");
});

test("returns null when only reading-mode tabs show the note", () => {
  const reading = { path: P, mode: "preview", editor: ed("stale") };
  assert.equal(pickEditor([reading], P, reading), null);
});

test("ignores tabs for other notes", () => {
  const other = { path: "Other.md", mode: "source", editor: ed("other") };
  assert.equal(pickEditor([other], P, other), null);
});
