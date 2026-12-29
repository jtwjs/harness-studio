import { useSyncExternalStore } from "react";
import {
  getTheme,
  subscribeTheme,
  type Theme,
  toggleTheme,
} from "./theme-store.ts";

export const useTheme = (): { theme: Theme; toggleTheme: () => void } => ({
  theme: useSyncExternalStore(subscribeTheme, getTheme),
  toggleTheme,
});
