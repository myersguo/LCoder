import { describe, expect, it } from "vitest";

import { closeWorkspaceTab, EMPTY_WORKSPACE_TABS, openWorkspaceTab } from "./workspace-tabs";
import type { DocumentTab } from "./types";

const tab: DocumentTab = { id: "file:src/lib.rs", kind: "file", path: "src/lib.rs", title: "lib.rs" };

describe("workspace tabs", () => {
  it("keeps identical relative paths isolated between projects", () => {
    const first = openWorkspaceTab(EMPTY_WORKSPACE_TABS, tab);
    const second = openWorkspaceTab(EMPTY_WORKSPACE_TABS, { ...tab, title: "second project" });
    expect(first.tabs[0].title).toBe("lib.rs");
    expect(second.tabs[0].title).toBe("second project");
    expect(closeWorkspaceTab(second, tab.id)).toEqual(EMPTY_WORKSPACE_TABS);
    expect(first.activeTabId).toBe(tab.id);
  });

  it("reactivates existing tabs without duplicating them", () => {
    const state = openWorkspaceTab(EMPTY_WORKSPACE_TABS, tab);
    expect(openWorkspaceTab(state, tab).tabs).toBe(state.tabs);
  });

  it("selects a neighbour when closing the active tab", () => {
    const state = openWorkspaceTab(openWorkspaceTab(EMPTY_WORKSPACE_TABS, tab), {
      ...tab, id: "file:README.md", path: "README.md"
    });
    expect(closeWorkspaceTab(state, "file:README.md").activeTabId).toBe(tab.id);
    expect(closeWorkspaceTab(state, tab.id).activeTabId).toBe("file:README.md");
  });
});
