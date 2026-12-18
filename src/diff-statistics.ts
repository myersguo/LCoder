import type { editor } from "monaco-editor";

export interface DiffStatistics {
  added: number;
  deleted: number;
}

export function countDiffLines(
  changes: readonly editor.IChange[] | null,
  contents?: { original: string; modified: string }
): DiffStatistics | null {
  if (changes === null) return null;
  return changes.reduce(
    (total, change) => ({
      added: total.added + lineCount(
        change.modifiedStartLineNumber, change.modifiedEndLineNumber, contents?.modified
      ),
      deleted: total.deleted + lineCount(
        change.originalStartLineNumber, change.originalEndLineNumber, contents?.original
      )
    }),
    { added: 0, deleted: 0 }
  );
}

function lineCount(start: number, end: number, content?: string): number {
  // Monaco uses end=0 for the empty side of a pure insertion or deletion.
  // Its empty text model still has a placeholder line, not a deleted/added line.
  if (content === "") return 0;
  return end === 0 ? 0 : Math.max(0, end - start + 1);
}
