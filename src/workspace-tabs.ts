import type { DocumentTab } from "./types";

export interface WorkspaceTabs {
  tabs: DocumentTab[];
  activeTabId: string | null;
}

export const EMPTY_WORKSPACE_TABS: WorkspaceTabs = { tabs: [], activeTabId: null };

export function openWorkspaceTab(state: WorkspaceTabs, tab: DocumentTab): WorkspaceTabs {
  return {
    tabs: state.tabs.some((item) => item.id === tab.id) ? state.tabs : [...state.tabs, tab],
    activeTabId: tab.id
  };
}

export function closeWorkspaceTab(state: WorkspaceTabs, id: string): WorkspaceTabs {
  const index = state.tabs.findIndex((tab) => tab.id === id);
  const tabs = state.tabs.filter((tab) => tab.id !== id);
  return {
    tabs,
    activeTabId: state.activeTabId === id
      ? tabs[Math.min(index, tabs.length - 1)]?.id ?? null
      : state.activeTabId
  };
}
