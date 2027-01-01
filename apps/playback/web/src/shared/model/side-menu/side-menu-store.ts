const STORAGE_KEY = "playback:side-menu";
const WIDENED = "widened";

/** 저장소를 막아 둔 브라우저에서는 `localStorage`를 부르기만 해도 던진다. */
const readSaved = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) === WIDENED;
  } catch {
    return false;
  }
};

const save = (isWidened: boolean) => {
  try {
    localStorage.setItem(STORAGE_KEY, isWidened ? WIDENED : "shrunk");
  } catch {
    // 못 적어도 이 창에서는 고른 대로 돈다.
  }
};

let isWidened = readSaved();
const listeners = new Set<() => void>();

export const isSideMenuWidened = (): boolean => isWidened;

export const toggleSideMenu = () => {
  isWidened = !isWidened;
  save(isWidened);
  listeners.forEach((notify) => notify());
};

export const subscribeSideMenu = (notify: () => void) => {
  listeners.add(notify);

  return () => {
    listeners.delete(notify);
  };
};
