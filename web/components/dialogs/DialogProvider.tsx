"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CreateTaskDialog, type CreateTaskDefaults } from "./CreateTaskDialog";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { CreateWorkspaceDialog } from "./CreateWorkspaceDialog";
import { CommandPalette } from "./CommandPalette";
import { CheckInDialog } from "./CheckInDialog";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { ModuleTogglesDialog } from "./ModuleTogglesDialog";
import { ConfirmProvider } from "@/components/ui/Confirm";
import { WhatsNewDialog } from "@/components/kairso/WhatsNewDialog";

interface DialogsApi {
  openCreateTask: (defaults?: CreateTaskDefaults) => void;
  openCreateProject: () => void;
  openCreateWorkspace: () => void;
  openCommandPalette: () => void;
  openCheckIn: () => void;
  openShortcuts: () => void;
  openModuleToggles: () => void;
  toggleFocusMode: () => void;
  toggleTheme: () => void;
}

const DialogContext = createContext<DialogsApi | null>(null);

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement ||
  t instanceof HTMLTextAreaElement ||
  t instanceof HTMLSelectElement ||
  (t as HTMLElement | null)?.isContentEditable === true;

export function DialogProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [task, setTask] = useState<CreateTaskDefaults | null>(null);
  const [project, setProject] = useState(false);
  const [workspace, setWorkspace] = useState(false);
  const [palette, setPalette] = useState(false);
  const [checkIn, setCheckIn] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [moduleToggles, setModuleToggles] = useState(false);
  const gChordRef = useRef<number>(0);

  const toggleFocusMode = useCallback(() => {
    window.dispatchEvent(new CustomEvent("kairso:toggle-focus"));
  }, []);

  const toggleTheme = useCallback(() => {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("kairso-theme", next);
    } catch {
      /* ignore */
    }
  }, []);

  const api = useMemo<DialogsApi>(
    () => ({
      openCreateTask: (d) => setTask(d ?? {}),
      openCreateProject: () => setProject(true),
      openCreateWorkspace: () => setWorkspace(true),
      openCommandPalette: () => setPalette(true),
      openCheckIn: () => setCheckIn(true),
      openShortcuts: () => setShortcuts(true),
      openModuleToggles: () => setModuleToggles(true),
      toggleFocusMode,
      toggleTheme,
    }),
    [toggleFocusMode, toggleTheme],
  );

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || document.querySelector("dialog[open]")) {
        return;
      }
      const key = e.key.toLowerCase();
      const now = Date.now();
      if (now - gChordRef.current < 800) {
        gChordRef.current = 0;
        const navMap: Record<string, string> = {
          h: "/",
          i: "/inbox",
          m: "/my-tasks",
          c: "/calendar",
          s: "/settings/members",
        };
        if (navMap[key]) {
          e.preventDefault();
          router.push(navMap[key]);
          return;
        }
      }
      if (key === "g") {
        gChordRef.current = now;
        return;
      }
      if (key === "c") {
        e.preventDefault();
        const m = pathname.match(/^\/projects\/([^/]+)/);
        setTask(m ? { projectId: m[1] } : {});
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcuts((o) => !o);
      } else if (key === "f") {
        e.preventDefault();
        toggleFocusMode();
      } else if (key === "t") {
        e.preventDefault();
        toggleTheme();
      }
    },
    [pathname, router, toggleFocusMode, toggleTheme],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  return (
    <DialogContext.Provider value={api}>
      <ConfirmProvider>
        {children}
        <CreateTaskDialog defaults={task} onClose={() => setTask(null)} />
        <CreateProjectDialog open={project} onClose={() => setProject(false)} />
        <CreateWorkspaceDialog open={workspace} onClose={() => setWorkspace(false)} />
        <CommandPalette open={palette} onClose={() => setPalette(false)} />
        <CheckInDialog open={checkIn} onClose={() => setCheckIn(false)} />
        <ShortcutsDialog open={shortcuts} onClose={() => setShortcuts(false)} />
        <ModuleTogglesDialog open={moduleToggles} onClose={() => setModuleToggles(false)} />
        <WhatsNewDialog />
      </ConfirmProvider>
    </DialogContext.Provider>
  );
}

export function useDialogs(): DialogsApi {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("useDialogs must be used within DialogProvider");
  return ctx;
}
