// Golden HTML snapshots: notes without role lines must render byte-identically
// across releases. Regenerate only for an intended markup change:
//   UPDATE_GOLDEN=1 node --test tests/golden.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { renderHtml } from "../src/render-core.mjs";
import { THEME_IDS, getTheme } from "../src/themes.mjs";

const dir = new URL("./fixtures/golden/", import.meta.url);
const notes = readdirSync(dir).filter((f) => f.endsWith(".md"));

for (const note of notes) {
  for (const id of THEME_IDS) {
    const snap = new URL(`${note.replace(/\.md$/, "")}.${id}.html`, dir);
    test(`golden: ${note} in theme ${id}`, () => {
      const out = renderHtml(readFileSync(new URL(note, dir), "utf8"), { css: "", theme: getTheme(id) });
      if (process.env.UPDATE_GOLDEN) writeFileSync(snap, out);
      assert.equal(out, readFileSync(snap, "utf8"));
    });
  }
}
