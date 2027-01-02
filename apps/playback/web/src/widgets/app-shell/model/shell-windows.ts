import { createContext, use } from "react";

interface ShellWindows {
  openPicker: () => void;
  openFolders: () => void;
}

export const ShellWindowsContext = createContext<ShellWindows | null>(null);

/** 본문에서 껍데기의 창을 연다. */
export const useShellWindows = (): ShellWindows => {
  const windows = use(ShellWindowsContext);
  if (!windows) throw new Error("AppShell 안에서만 쓴다");

  return windows;
};
