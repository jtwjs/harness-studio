import { useSyncExternalStore } from "react";
import {
  areLetterKeysOn,
  setLetterKeysOn,
  subscribeLetterKeys,
} from "./letter-keys-store.ts";

export const useLetterKeySetting = () => ({
  isOn: useSyncExternalStore(subscribeLetterKeys, areLetterKeysOn),
  setIsOn: setLetterKeysOn,
});
