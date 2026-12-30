import type { Scene } from "@/shared/api";

/** 주소에 담는 값이다. */
export const sceneKey = ({ call, at, ruleValue }: Scene) =>
  `${call ?? at}~${ruleValue}`;
