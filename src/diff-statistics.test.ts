import { describe, expect, it } from "vitest";

import { countDiffLines } from "./diff-statistics";

describe("countDiffLines", () => {
  it("distinguishes pending computation from an unchanged file", () => {
    expect(countDiffLines(null)).toBeNull();
    expect(countDiffLines([])).toEqual({ added: 0, deleted: 0 });
  });

  it("counts pure insertions including the first line", () => {
    expect(countDiffLines([{
      originalStartLineNumber: 0, originalEndLineNumber: 0,
      modifiedStartLineNumber: 1, modifiedEndLineNumber: 45
    }])).toEqual({ added: 45, deleted: 0 });
  });

  it("counts pure deletions without treating the insertion point as a line", () => {
    expect(countDiffLines([{
      originalStartLineNumber: 1, originalEndLineNumber: 49,
      modifiedStartLineNumber: 10, modifiedEndLineNumber: 0
    }])).toEqual({ added: 0, deleted: 49 });
  });

  it("does not count Monaco's placeholder line on an empty file side", () => {
    const changes = [{
      originalStartLineNumber: 1, originalEndLineNumber: 1,
      modifiedStartLineNumber: 1, modifiedEndLineNumber: 3
    }];
    expect(countDiffLines(changes, { original: "", modified: "a\nb\nc" }))
      .toEqual({ added: 3, deleted: 0 });
    expect(countDiffLines(changes, { original: "\n", modified: "" }))
      .toEqual({ added: 0, deleted: 1 });
  });

  it("sums replacements and separate hunks with inclusive line numbers", () => {
    expect(countDiffLines([
      { originalStartLineNumber: 2, originalEndLineNumber: 3,
        modifiedStartLineNumber: 2, modifiedEndLineNumber: 5 },
      { originalStartLineNumber: 8, originalEndLineNumber: 8,
        modifiedStartLineNumber: 10, modifiedEndLineNumber: 10 }
    ])).toEqual({ added: 5, deleted: 3 });
  });
});
