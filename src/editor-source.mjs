// Picks the editor whose text is newest for a note.
// A note open in several tabs can show stale text in a reading-mode tab,
// so prefer the active tab, then any tab in editing mode. Reading-mode
// tabs are never trusted; the caller falls back to the file on disk.
export function pickEditor(views, path, active) {
  if (active && active.path === path && active.editor && active.mode === "source") return active.editor;
  return views.find((v) => v && v.path === path && v.editor && v.mode === "source")?.editor ?? null;
}
