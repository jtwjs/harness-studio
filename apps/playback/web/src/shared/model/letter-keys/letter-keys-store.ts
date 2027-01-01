const STORAGE_KEY = "playback:letter-keys";
const OFF = "off";

/** 저장소를 막아 둔 브라우저에서는 `localStorage`를 부르기만 해도 던진다. */
const readSaved = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== OFF;
  } catch {
    return true;
  }
};

const save = (isOn: boolean) => {
  try {
    localStorage.setItem(STORAGE_KEY, isOn ? "on" : OFF);
  } catch {
    // 못 적어도 이 창에서는 고른 대로 돈다.
  }
};

let isOn = readSaved();
const listeners = new Set<() => void>();

export const areLetterKeysOn = (): boolean => isOn;

export const setLetterKeysOn = (next: boolean) => {
  isOn = next;
  save(next);
  listeners.forEach((notify) => notify());
};

export const subscribeLetterKeys = (notify: () => void) => {
  listeners.add(notify);

  return () => {
    listeners.delete(notify);
  };
};
