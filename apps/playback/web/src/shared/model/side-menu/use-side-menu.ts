import { useSyncExternalStore } from "react";
import {
  isSideMenuWidened,
  subscribeSideMenu,
  toggleSideMenu,
} from "./side-menu-store.ts";

/** 넓은 창에서 고른 상태다. */
export const useSideMenu = () => ({
  isWidened: useSyncExternalStore(subscribeSideMenu, isSideMenuWidened),
  toggle: toggleSideMenu,
});
