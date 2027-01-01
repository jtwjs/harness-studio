import type { RuleDetailResponse, RuleReasonsResponse } from "@/shared/api";

export type RuleVerdict = NonNullable<RuleDetailResponse["verdicts"]>[number];

/** `none`은 받았는데 기록에 없다는 뜻이다. `all-failed`는 까닭을 하나도 받지 못해 묶음의 머리 아래에서 한 번만 알린다. */
type MissingReason = { kind: "none" | "waiting" | "failed" | "all-failed" };
export type PlaceReason = { kind: "found"; text: string } | MissingReason;
export type PlaceWithReason = { place: string; reason: PlaceReason };

export const REASON_FAILED = "까닭을 받지 못했다";

/** 서버는 자리를 적지 않은 위반의 까닭을 빈 글자에 붙여 준다. */
export const NO_PLACE = "";

/** 묶음마다 처음 보이는 줄의 수다. */
export const VERDICTS_PER_GROUP = 10;
/** 판정마다 처음 보이는 자리의 수다. */
export const PLACES_PER_VERDICT = 3;

/** 이으면 받은 글 그대로다. */
export const splitAfterSlashes = (place: string): string[] =>
  place.split(/(?<=\/)/);

interface ReceivedReasons {
  /** 한 번도 받지 못했으면 `undefined`다. */
  reasons: RuleReasonsResponse["reasons"] | undefined;
  isFetching: boolean;
  isFetched: boolean;
  /** 마지막으로 받은 것이 실패했다. 앞에 받은 까닭은 남아 있을 수 있다. */
  isError: boolean;
}

const missingReason = ({
  reasons,
  isFetching,
  isFetched,
  isError,
}: ReceivedReasons): MissingReason => {
  if (reasons === undefined) {
    return { kind: isFetched ? "all-failed" : "waiting" };
  }
  if (isFetching) return { kind: "waiting" };

  return { kind: isError ? "failed" : "none" };
};

/** 자리를 적지 않은 위반이면 `NO_PLACE` 하나다. */
export const placesWithReasons = (
  { call, places }: Pick<RuleVerdict, "call" | "places">,
  received: ReceivedReasons,
): PlaceWithReason[] => {
  const reasonOf = (place: string): PlaceReason => {
    const found = received.reasons?.find(
      (reason) => reason.call === call && reason.place === place,
    );

    return found
      ? { kind: "found", text: found.reason }
      : missingReason(received);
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
