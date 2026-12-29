export type Theme = "light" | "dark";

const STORAGE_KEY = "playback:theme";

/** 저장소를 막아 둔 브라우저에서는 `localStorage`를 부르기만 해도 던진다. */
const readChosen = (): Theme | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
};

const saveChosen = (theme: Theme) => {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // 못 적어도 이 창에서는 고른 판을 쓴다.
  }
};

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)");

/** 사용자가 바꾼 적이 없으면 `null`이다. */
let chosen = readChosen();
const listeners = new Set<() => void>();

export const getTheme = (): Theme =>
  chosen ?? (systemDark().matches ? "dark" : "light");

export const toggleTheme = () => {
  chosen = getTheme() === "dark" ? "light" : "dark";
  saveChosen(chosen);
  listeners.forEach((notify) => notify());
};

export const subscribeTheme = (notify: () => void) => {
  const system = systemDark();
  listeners.add(notify);
  system.addEventListener("change", notify);

  return () => {
    listeners.delete(notify);
    system.removeEventListener("change", notify);
  };
};
