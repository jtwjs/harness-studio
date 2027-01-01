import { useSyncExternalStore } from "react";
import {
  isSideMenuWidened,
  subscribeSideMenu,
  toggleSideMenu,
} from "./side-menu-store.ts";

/** 넓은 창에서 고른 상태다. 좁은 창의 모양은 부르는 쪽이 정한다. */
export const useSideMenu = () => ({
  isWidened: useSyncExternalStore(subscribeSideMenu, isSideMenuWidened),
  toggle: toggleSideMenu,
});
