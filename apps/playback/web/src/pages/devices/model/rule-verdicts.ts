import type { RuleDetailResponse, RuleReasonsResponse } from "@/shared/api";

export type RuleVerdict = NonNullable<RuleDetailResponse["verdicts"]>[number];

/** `none`은 받았는데 기록에 없다는 뜻이다. */
export type PlaceReason =
  { kind: "found"; text: string } | { kind: "none" | "waiting" | "failed" };
export type PlaceWithReason = { place: string; reason: PlaceReason };

/** 서버는 자리를 적지 않은 위반의 까닭을 빈 글자에 붙여 준다. */
export const NO_PLACE = "";

/** 묶음마다 처음 보이는 줄의 수다. */
export const VERDICTS_PER_GROUP = 10;
/** 판정마다 처음 보이는 자리의 수다. */
export const PLACES_PER_VERDICT = 3;

/** 이으면 받은 글 그대로다. */
export const splitAfterSlashes = (place: string): string[] =>
  place.split(/(?<=\/)/);

/** 자리를 적지 않은 위반이면 `NO_PLACE` 하나다. */
export const placesWithReasons = (
  { call, places }: Pick<RuleVerdict, "call" | "places">,
  received: RuleReasonsResponse["reasons"] | "waiting" | "failed",
): PlaceWithReason[] => {
  const reasonOf = (place: string): PlaceReason => {
    if (typeof received === "string") return { kind: received };
    const found = received.find(
      (reason) => reason.call === call && reason.place === place,
    );

    return found ? { kind: "found", text: found.reason } : { kind: "none" };
  };

  return (places.length === 0 ? [NO_PLACE] : places).map((place) => ({
    place,
    reason: reasonOf(place),
  }));
};

const GROUP_TITLES: { result: RuleVerdict["result"]; title: string }[] = [
  { result: "violated", title: "위반한 때" },
  { result: "kept", title: "지킨 때" },
  { result: "notApplicable", title: "해당 없음" },
  { result: "unknown", title: "모름" },
];

/** 묶음 안의 차례는 받은 차례 그대로다. 판정이 없는 묶음은 뺀다. */
export const verdictGroups = (verdicts: RuleVerdict[]) =>
  GROUP_TITLES.map(({ result, title }) => ({
    result,
    title,
    verdicts: verdicts.filter((verdict) => verdict.result === result),
  })).filter((group) => group.verdicts.length > 0);
