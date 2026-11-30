import { test } from "node:test";
import assert from "node:assert/strict";
import { frontmatterEdit, readOverrides } from "../src/overrides.mjs";

const SRC = "---\nname: A\ncv-theme: classic\n---\n\nBody stays.\n";
const apply = (src, e) => src.slice(0, e.from) + e.text + src.slice(e.to);

test("replaces only the frontmatter block", () => {
  const e = frontmatterEdit(SRC, "cv-theme", "modern");
  assert.equal(e.from, 0);
  assert.equal(SRC.slice(e.to), "\n\nBody stays.\n");
  const out = apply(SRC, e);
  assert.equal(readOverrides(out).theme, "modern");
  assert.ok(out.endsWith("\n\nBody stays.\n"));
});

test("adds the key when missing", () => {
  const src = "---\nname: A\n---\nBody\n";
  assert.equal(readOverrides(apply(src, frontmatterEdit(src, "cv-theme", "modern"))).theme, "modern");
});

test("removes the key for the default theme", () => {
  const out = apply(SRC, frontmatterEdit(SRC, "cv-theme", ""));
  assert.ok(!out.includes("cv-theme"));
});

test("returns null without frontmatter or when nothing changes", () => {
  assert.equal(frontmatterEdit("Body only\n", "cv-theme", "modern"), null);
  assert.equal(frontmatterEdit(SRC, "cv-theme", "classic"), null);
});
