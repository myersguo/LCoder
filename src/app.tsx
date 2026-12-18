import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  Braces,
  ChevronLeft,
  ChevronRight,
  Code2,
  FolderOpen,
  GitBranch,
  GitPullRequestArrow,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldQuestion,
  SunMoon,
  TerminalSquare
} from "lucide-react";

import {
  activateWorkspace,
  chooseWorkspace,
  readRepository,
  restoreWorkspace,
  setWorkspaceTrusted,
  watchWorkspace
} from "./api";
import { resizePane } from "./layout";
import { Navigator } from "./navigator";
import { TerminalPane } from "./terminal-pane";
import {
  closeWorkspaceTab,
  EMPTY_WORKSPACE_TABS,
  openWorkspaceTab,
  type WorkspaceTabs
} from "./workspace-tabs";
import type {
  AiCodeAction,
  AiCodeRequest,
  CodeSelection,
  DocumentTab,
  RepositorySummary,
  WorkspaceSummary
} from "./types";

const EditorPane = lazy(() =>
  import("./editor-pane").then((module) => ({ default: module.EditorPane }))
);

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSummary | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [repositories, setRepositories] = useState<Record<string, RepositorySummary>>({});
  const [mode, setMode] = useState<"browse" | "review">("browse");
  const [workspaceTabs, setWorkspaceTabs] = useState<Record<string, WorkspaceTabs>>({});
  const [revision, setRevision] = useState(0);
  const [changedPaths, setChangedPaths] = useState<string[] | null>([]);
  const [error, setError] = useState<string | null>(null);
  const [leftWidth, setLeftWidth] = useState(
    () => Number(window.localStorage.getItem("lcoder.left-width")) || 240
  );
  const [rightWidth, setRightWidth] = useState(
    () => Number(window.localStorage.getItem("lcoder.right-width")) || 430
  );
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (window.localStorage.getItem("lcoder.theme.v2") as "dark" | "light") || "light"
  );
  const [terminalRunning, setTerminalRunning] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [aiCodeRequest, setAiCodeRequest] = useState<AiCodeRequest | null>(null);
  const revisionRef = useRef(0);
  const aiCodeRequestId = useRef(0);
  const workspaceSelectionGeneration = useRef(0);
  const [selectingWorkspace, setSelectingWorkspace] = useState(false);
  const { tabs, activeTabId } = workspaceTabs[workspace?.id ?? ""] ?? EMPTY_WORKSPACE_TABS;
  const repository = repositories[workspace?.id ?? ""] ?? null;

  const updateWorkspace = useCallback((selected: WorkspaceSummary) => {
    setWorkspace((current) => current?.id === selected.id ? selected : current);
    setWorkspaces((current) => current.some((item) => item.id === selected.id)
      ? current.map((item) => item.id === selected.id ? selected : item)
      : [...current, selected]);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("lcoder.theme.v2", theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem("lcoder.left-width", String(leftWidth));
  }, [leftWidth]);

  useEffect(() => {
    window.localStorage.setItem("lcoder.right-width", String(rightWidth));
  }, [rightWidth]);

  useEffect(() => {
    const generation = workspaceSelectionGeneration.current;
    void restoreWorkspace()
      .then((restored) => {
        if (generation === workspaceSelectionGeneration.current) {
          if (restored) {
            setWorkspace(restored);
            updateWorkspace(restored);
          }
        }
      })
      .catch(() => undefined);
  }, [updateWorkspace]);

  useEffect(() => {
    if (!workspace) {
      return;
    }
    let cancelled = false;
    void readRepository(workspace.id)
      .then((summary) => {
        if (!cancelled) setRepositories((current) => ({ ...current, [workspace.id]: summary }));
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason));
      });
    return () => {
      cancelled = true;
    };
  }, [revision, workspace]);

  useEffect(() => {
    if (!workspace) return;
    let stopped = false;
    const timer = window.setInterval(() => {
      void watchWorkspace(workspace.id, revisionRef.current)
        .then((state) => {
          if (stopped || !state.changed) return;
          revisionRef.current = state.revision;
          setChangedPaths(state.changedPaths);
          setRevision((current) => current + 1);
        })
        .catch(() => undefined);
    }, 800);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [workspace]);

  const selectWorkspace = async (workspaceId?: string) => {
    if (selectingWorkspace || (workspaceId !== undefined && workspaceId === workspace?.id)) return;
    if (
      terminalRunning &&
      !window.confirm("Changing workspace will stop the active terminal. Continue?")
    ) {
      return;
    }
    const generation = ++workspaceSelectionGeneration.current;
    setSelectingWorkspace(true);
    try {
      const selected = workspaceId
        ? await activateWorkspace(workspaceId)
        : await chooseWorkspace();
      if (generation !== workspaceSelectionGeneration.current) return;
      if (!selected) return;
      setWorkspace(selected);
      updateWorkspace(selected);
      setAiCodeRequest(null);
      revisionRef.current = 0;
      setChangedPaths([]);
      setRevision((current) => current + 1);
      setError(null);
      setTerminalOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (generation === workspaceSelectionGeneration.current) setSelectingWorkspace(false);
    }
  };

  const openTab = useCallback((workspaceId: string, tab: DocumentTab) => {
    setWorkspaceTabs((current) => ({
      ...current,
      [workspaceId]: openWorkspaceTab(current[workspaceId] ?? EMPTY_WORKSPACE_TABS, tab)
    }));
  }, []);

  const activateTab = (id: string) => {
    if (!workspace) return;
    setWorkspaceTabs((current) => ({
      ...current,
      [workspace.id]: { ...(current[workspace.id] ?? EMPTY_WORKSPACE_TABS), activeTabId: id }
    }));
  };

  const closeTab = useCallback(
    (id: string) => {
      if (!workspace) return;
      setWorkspaceTabs((current) => ({
        ...current,
        [workspace.id]: closeWorkspaceTab(current[workspace.id] ?? EMPTY_WORKSPACE_TABS, id)
      }));
    },
    [workspace]
  );

  const refresh = () => {
    setChangedPaths(null);
    setRevision((current) => current + 1);
  };

  const requestAiAction = useCallback((action: AiCodeAction, selection: CodeSelection) => {
    setTerminalOpen(true);
    setAiCodeRequest({
      id: ++aiCodeRequestId.current,
      action,
      selection
    });
  }, []);
  return (
    <div className="app" style={{ "--left-width": `${leftWidth}px`, "--right-width": `${rightWidth}px` } as React.CSSProperties}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Braces size={18} strokeWidth={2.1} />
          </div>
          <div>
            <strong>LCoder</strong>
            <span>LOCAL REVIEW WORKBENCH</span>
          </div>
        </div>

        <button className="workspace-switcher" disabled={selectingWorkspace} onClick={() => void selectWorkspace()} type="button">
          <FolderOpen size={15} />
          {workspace ? (
            <span>
              <strong>{workspace.name}</strong>
              <small>{workspace.path}</small>
            </span>
          ) : (
            <span>
              <strong>Open workspace</strong>
              <small>Choose a local code directory</small>
            </span>
          )}
          <ChevronRight size={14} />
        </button>

        <div className="mode-switch segmented" aria-label="Workspace mode">
          <button className={mode === "browse" ? "selected" : ""} onClick={() => setMode("browse")} type="button">
            <Code2 size={13} /> Browse
          </button>
          <button className={mode === "review" ? "selected" : ""} onClick={() => setMode("review")} type="button">
            <GitPullRequestArrow size={13} /> Review
          </button>
        </div>

        <div className="topbar-spacer" />
        {repository?.isRepository ? (
          <div className="branch-indicator">
            <GitBranch size={13} />
            <span>{repository.branch ?? "Detached HEAD"}</span>
            {repository.dirtyFiles ? <b>{repository.dirtyFiles}</b> : null}
          </div>
        ) : null}
        {workspace ? (
          <button
            className={`trust-button ${workspace.trusted ? "trusted" : ""}`}
            onClick={() => {
              if (
                !window.confirm(
                  workspace.trusted
                    ? "Revoke trust for this workspace? Any active terminal will stop."
                    : "Trusting this workspace allows Shell and AI terminals to execute its code. Continue?"
                )
              ) {
                return;
              }
              void setWorkspaceTrusted(workspace.id, !workspace.trusted)
                .then(updateWorkspace)
                .catch((reason: unknown) =>
                  setError(reason instanceof Error ? reason.message : String(reason))
                );
            }}
            type="button"
          >
            {workspace.trusted ? <ShieldCheck size={13} /> : <ShieldQuestion size={13} />}
            {workspace.trusted ? "Trusted" : "Read only"}
          </button>
        ) : null}
        <button className="icon-button top-icon" onClick={refresh} title="Refresh workspace" type="button">
          <RefreshCw size={14} />
        </button>
        <button
          className="icon-button top-icon"
          onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
          title="Toggle theme"
          type="button"
        >
          <SunMoon size={14} />
        </button>
        <button
          aria-label="Toggle terminal"
          aria-controls="ai-terminal-panel"
          aria-expanded={terminalOpen}
          className={`icon-button top-icon terminal-toggle ${terminalOpen ? "selected" : ""}`}
          onClick={() => setTerminalOpen((current) => !current)}
          title="Toggle terminal"
          type="button"
        >
          <TerminalSquare size={14} />
        </button>
      </header>

      {error ? (
        <div className="global-error">
          <span>{error}</span>
          <button onClick={() => setError(null)} type="button">Dismiss</button>
        </div>
      ) : null}
      {workspace?.warning ? <div className="workspace-warning">{workspace.warning}</div> : null}

      {workspaces.length ? (
        <nav className="workspace-tabs" aria-label="Open projects">
          {workspaces.map((item) => (
            <button
              aria-current={item.id === workspace?.id ? "page" : undefined}
              className={item.id === workspace?.id ? "active" : ""}
              disabled={selectingWorkspace}
              key={item.id}
              onClick={() => void selectWorkspace(item.id)}
              title={item.path}
              type="button"
            >
              <FolderOpen size={13} />
              <span>{item.name}</span>
            </button>
          ))}
          <button
            aria-label="Add project"
            className="workspace-add"
            disabled={selectingWorkspace}
            onClick={() => void selectWorkspace()}
            type="button"
          >
            <Plus size={13} /> Add project
          </button>
        </nav>
      ) : null}

      <main className="workbench">
        <section className="left-panel" style={{ width: leftWidth }}>
          {workspace ? (
            workspaces.map((item) => {
              const state = workspaceTabs[item.id] ?? EMPTY_WORKSPACE_TABS;
              return (
                <div className="project-navigator" hidden={item.id !== workspace.id} key={item.id}>
                  <Navigator
                    activeTab={state.tabs.find((tab) => tab.id === state.activeTabId) ?? null}
                    mode={mode}
                    onOpen={(tab) => openTab(item.id, tab)}
                    repository={repositories[item.id] ?? null}
                    revision={item.id === workspace.id ? revision : 0}
                    workspace={item}
                  />
                </div>
              );
            })
          ) : (
            <div className="navigator no-workspace">
              <div className="navigator-empty">
                <FolderOpen size={27} />
                <p>No workspace open</p>
                <span>Choose a local directory to begin.</span>
                <button className="primary-button" onClick={() => void selectWorkspace()} type="button">
                  Open directory
                </button>
              </div>
            </div>
          )}
        </section>

        <ResizeHandle
          label="Resize navigator"
          onChange={(delta) =>
            setLeftWidth((current) => resizePane(current, delta, 200, 420))
          }
        />

        <div className="center-panel">
          <Suspense fallback={<div className="editor-loading">Loading code viewer…</div>}>
            <EditorPane
              key={workspace?.id ?? "no-workspace"}
              activeTabId={activeTabId}
              onActivate={activateTab}
              onClose={closeTab}
              onAiAction={requestAiAction}
              changedPaths={changedPaths}
              revision={revision}
              tabs={tabs}
              theme={theme}
              workspace={workspace}
            />
          </Suspense>
        </div>

        {terminalOpen ? (
          <ResizeHandle
            label="Resize terminal"
            onChange={(delta) =>
              setRightWidth((current) => resizePane(current, delta, 300, 620, -1))
            }
          />
        ) : (
          <button
            aria-controls="ai-terminal-panel"
            aria-expanded={false}
            aria-label="Expand AI terminal"
            className="terminal-collapsed"
            onClick={() => setTerminalOpen(true)}
            type="button"
          >
            <ChevronLeft size={14} />
            <TerminalSquare size={15} />
            <span>AI TERMINAL</span>
            {terminalRunning ? <i aria-label="Terminal running" /> : null}
          </button>
        )}

        <section
          className={`right-panel ${terminalOpen ? "compact-open" : ""}`}
          hidden={!terminalOpen}
          id="ai-terminal-panel"
          style={{ width: rightWidth }}
        >
          <TerminalPane
            aiCodeRequest={aiCodeRequest}
            key={workspace?.id ?? "no-workspace"}
            onCollapse={() => setTerminalOpen(false)}
            onRunningChange={setTerminalRunning}
            onWorkspaceChange={updateWorkspace}
            theme={theme}
            workspace={workspace}
          />
        </section>
      </main>
    </div>
  );
}

function ResizeHandle({
  label,
  onChange
}: {
  label: string;
  onChange: (delta: number) => void;
}) {
  const last = useRef(0);
  const start = (clientX: number) => {
    last.current = clientX;
    const move = (event: PointerEvent) => {
      const delta = event.clientX - last.current;
      last.current = event.clientX;
      onChange(delta);
    };
    const stop = () => {
      document.body.classList.remove("resizing");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    document.body.classList.add("resizing");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop, { once: true });
  };
  return (
    <div
      aria-label={label}
      aria-orientation="vertical"
      className="resize-handle"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") onChange(-8);
        if (event.key === "ArrowRight") onChange(8);
      }}
      onPointerDown={(event) => start(event.clientX)}
      role="separator"
      tabIndex={0}
    />
  );
}
