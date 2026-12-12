import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCv, renderHtml } from "../src/render-core.mjs";
import { THEME_IDS, getTheme } from "../src/themes.mjs";

const FRONT = `---
name: Test Person
headline: Technical Writer
email: test@example.com
phone: 000-000
location: Nowhere
website: https://example.com/?a=1 | Portfolio
type: cv
status: draft
base-master: "[[Some Master]]"
---
`;

const FULL = `${FRONT}
Summary line with a docs-as-code mention.

## Experience

### Acme · Writer · 01/2020 – Present

- Wrote the docs.

## Projects

### Side project · 2023

- Built a thing.

## Technical

- Git, Python

## Open source and community

- Filed bugs.

## Skills

### Docs

writing, editing

## Education

### BSc · Physics · Some University · 2005

## Languages

- English | Native

## Fun fact

I build guitar pedals.
`;

const css = "body { color: #000; }";
const html = (src) => renderHtml(src, { css });
const between = (s, open, close) => s.slice(s.indexOf(open), s.indexOf(close));

test("parseCv reads frontmatter, summary, and every ## section", () => {
  const { meta, summary, sections } = parseCv(FULL);
  assert.equal(meta.name, "Test Person");
  assert.equal(meta.website, "https://example.com/?a=1 | Portfolio");
  assert.equal(summary, "Summary line with a docs-as-code mention.");
  assert.deepEqual(Object.keys(sections), [
    "Experience",
    "Projects",
    "Technical",
    "Open source and community",
    "Skills",
    "Education",
    "Languages",
    "Fun fact",
  ]);
});

test("parseCv keeps extra frontmatter properties without affecting rendering", () => {
  const { meta } = parseCv(FULL);
  assert.equal(meta.type, "cv");
  assert.equal(meta["base-master"], '"[[Some Master]]"');
});

test("parseCv does not split on ### item headings", () => {
  const { sections } = parseCv(FULL);
  assert.match(sections.Experience, /^### Acme/);
  assert.equal(Object.keys(sections).includes("Acme · Writer · 01/2020 – Present"), false);
});

test("parseCv throws without frontmatter", () => {
  assert.throws(() => parseCv("## Experience\n"), /missing frontmatter/);
});

test("a note with no sections gives an empty section map", () => {
  const { summary, sections } = parseCv(`${FRONT}\nJust a summary.\n`);
  assert.equal(summary, "Just a summary.");
  assert.deepEqual(sections, {});
});

test("renderHtml puts Experience and Projects in main", () => {
  const out = html(FULL);
  const main = between(out, "<main>", "</main>");
  assert.match(main, /<h2>Experience<\/h2>/);
  assert.match(main, /<h2>Projects<\/h2>/);
  assert.doesNotMatch(main, /<h2>Technical<\/h2>/);
});

test("renderHtml puts the sidebar sections in aside, in order", () => {
  const aside = between(html(FULL), "<aside>", "</aside>");
  const order = ["Technical", "Open source and community", "Skills", "Education", "Languages", "Fun fact"].map(
    (t) => aside.indexOf(`<h2>${t}</h2>`),
  );
  assert.ok(order.every((i) => i >= 0), "every sidebar section renders");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "sections keep the expected order");
});

test("optional sections are omitted when absent", () => {
  const out = html(`${FRONT}\nSummary.\n\n## Skills\n\n### Docs\n\nwriting\n`);
  for (const t of ["Technical", "Open source and community", "Fun fact", "Experience"]) {
    assert.doesNotMatch(out, new RegExp(`<h2>${t}</h2>`));
  }
  assert.match(out, /<h2>Skills<\/h2>/);
});

test("unknown sections are ignored", () => {
  const out = html(`${FULL}\n## Hobbies\n\nChess.\n`);
  assert.doesNotMatch(out, /Hobbies/);
});

test("renderHtml renders Markdown inside the free-text sections", () => {
  const out = html(FULL);
  assert.match(out, /<li>Git, Python<\/li>/);
  assert.match(out, /<p>I build guitar pedals\.<\/p>/);
});

test("renderHtml puts the font faces ahead of the stylesheet", () => {
  const out = renderHtml(FULL, { css: "body { margin: 0 }", fonts: "@font-face { font-family: X; }" });
  assert.match(out, /<style>@font-face \{ font-family: X; \}\nbody \{ margin: 0 \}<\/style>/);
});

test("skill keywords are separated by plain commas", () => {
  const out = html(`${FRONT}\nSummary.\n\n## Skills\n\n### Docs\n\nwriting, editing, docs-as-code\n`);
  assert.match(out, /<p class="kw">Writing, editing, <span class="nb">docs-as-code<\/span><\/p>/);
  assert.doesNotMatch(out, /·/);
});

test("Markdown links in item headings render as links", () => {
  const out = html(
    `${FRONT}\nSummary.\n\n## Experience\n\n### [Acme](https://acme.example/x) · [Writer](https://acme.example/w) · 2020\n\n- Did it.\n\n## Projects\n\n### [Side project](https://example.com/p) · 2023\n\n- Built it.\n`,
  );
  assert.match(out, /<span class="company"><a href="https:\/\/acme\.example\/x">Acme<\/a><\/span>/);
  assert.match(out, /<span class="position"><a href="https:\/\/acme\.example\/w">Writer<\/a><\/span>/);
  assert.match(out, /<span class="company"><a href="https:\/\/example\.com\/p">Side project<\/a><\/span>/);
  assert.doesNotMatch(out, /\]\(https/);
});

test("heading links are underlined in the stylesheet", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(new URL("../src/themes/modern.css", import.meta.url), "utf8");
  assert.match(css, /\.item-head a\s*\{[^}]*text-decoration:\s*underline/);
});

test("long position titles span the full width so they do not wrap under the date", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(new URL("../src/themes/modern.css", import.meta.url), "utf8");
  assert.match(css, /\.position\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
});

test("hyphenated words are kept unbroken", () => {
  assert.match(html(FULL), /<span class="nb">docs-as-code<\/span>/);
});

// Role rows: `#### Title · period` lines under one company.
const exp = (body) => `${FRONT}\nSummary.\n\n## Experience\n\n${body}\n`;
const mainOf = (src, theme) => between(renderHtml(src, { css, theme: getTheme(theme) }), "<main>", "</main>");
const ROW = (title, period) =>
  `<div class="role"><span class="role-title">${title}</span> <span class="date">${period}</span></div>`;

test("consecutive role lines render as compact rows, then the company's bullets", () => {
  const out = mainOf(
    exp("### Acme · 01/2018 – Present\n\n#### Lead Writer · 01/2021 – Present\n#### Writer · 01/2018 – 12/2020\n\n- Wrote docs."),
    "a",
  );
  assert.equal(
    out.slice(out.indexOf("<article")),
    `<article class="group"><div class="item-head"><span class="company">Acme</span><span class="date">01/2018 – Present</span></div>` +
      `<div class="roles">${ROW("Lead Writer", "01/2021 – Present")}${ROW("Writer", "01/2018 – 12/2020")}</div>` +
      `<ul>\n<li>Wrote docs.</li>\n</ul>\n</article></section>`,
  );
});

test("text between role lines belongs to the role above it", () => {
  const out = mainOf(
    exp("### Acme · 2018 – Present\n\nIntro line.\n\n#### Lead · 2021 – Present\n\n- Led.\n\n#### Writer · 2018 – 2020\n\n- Wrote."),
    "b",
  );
  const order = ["<p>Intro line.</p>", ROW("Lead", "2021 – Present"), "<li>Led.</li>", ROW("Writer", "2018 – 2020"), "<li>Wrote.</li>"].map((s) =>
    out.indexOf(s),
  );
  assert.ok(order.every((i) => i >= 0), "every part renders");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "intro, then each role with its own bullets");
  assert.equal(out.match(/<div class="roles">/g).length, 2);
});

test("role rows render the same in every theme, under a classic or modern head", () => {
  const src = exp("### Acme · Writer · 2018 – Present\n\n#### Intern · 06/2017 – 12/2017\n\n- Did it.");
  for (const id of THEME_IDS) {
    const out = mainOf(src, id);
    assert.match(out, /<article class="group">/, id);
    assert.ok(out.includes(ROW("Intern", "06/2017 – 12/2017")), id);
    assert.match(out, /<span class="position">Writer<\/span>/, id);
  }
});

test("a role without a valid period keeps its text as the title and shows no date", () => {
  const out = mainOf(exp("### Acme · 2018\n\n#### Writer · Jan 2018\n\n- x"), "a");
  assert.match(out, /<div class="role"><span class="role-title">Writer · Jan 2018<\/span><\/div>/);
});

test("role titles take inline Markdown and links", () => {
  const out = mainOf(exp("### Acme · 2018\n\n#### [Writer](https://example.com/w) · 2018\n\n- x"), "a");
  assert.match(out, /<span class="role-title"><a href="https:\/\/example\.com\/w">Writer<\/a><\/span>/);
});

test("#### outside Experience is not a role line", () => {
  const out = html(`${FRONT}\nSummary.\n\n## Projects\n\n### Thing · 2023\n\n#### Sub · 2023\n\n- x\n`);
  assert.match(out, /<h4>Sub · 2023<\/h4>/);
  assert.doesNotMatch(out, /class="role/);
});

test("role rows put the date in its own column and never split, in both stylesheets", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const f of ["modern.css", "classic.css"]) {
    const text = await readFile(new URL(`../src/themes/${f}`, import.meta.url), "utf8");
    // one flex row per role, title left and date right, like the entry head
    assert.match(text, /\.role\s*\{[^}]*display:\s*flex[^}]*justify-content:\s*space-between/, f);
    // a long title wraps; the date keeps its width (.date itself is nowrap)
    assert.match(text, /\.role \.date\s*\{[^}]*flex:\s*none/, f);
    assert.match(text, /\.date\s*\{[^}]*white-space:\s*nowrap/, f);
    assert.match(text, /\.roles\s*\{[^}]*break-inside:\s*avoid/, f);
    // rows sit far enough apart that PDF text extraction keeps title and date together
    assert.match(text, /\.role \+ \.role\s*\{\s*margin-top:\s*(var\(--s3\)|[4-9]pt)/, f);
  }
});

test("parseCv accepts Windows line endings", () => {
  const { meta, sections } = parseCv(FULL.replace(/\n/g, "\r\n"));
  assert.equal(meta.name, "Test Person");
  assert.ok(sections.Experience);
});
