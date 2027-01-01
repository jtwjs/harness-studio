import { useState } from "react";

import { formatCount } from "@/shared/lib/format-count";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  NO_PLACE,
  type PlaceReason,
  PLACES_PER_VERDICT,
  type PlaceWithReason,
  REASON_FAILED,
  splitAfterSlashes,
} from "../../model/rule-verdicts";
import { MoreButton } from "../more-button";

interface VerdictPlacesProps {
  places: PlaceWithReason[];
}

export const VerdictPlaces = ({ places }: VerdictPlacesProps) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? places : places.slice(0, PLACES_PER_VERDICT);
  const restCount = places.length - shown.length;
  const unplaced = places.find(({ place }) => place === NO_PLACE);

  if (unplaced) {
    return (
      <>
        <p className="text-ink-mute">자리 기록 없음</p>
        <ReasonLine reason={unplaced.reason} />
      </>
    );
  }

  return (
    <>
      <ul aria-label="위반한 자리" className="flex flex-col gap-1">
        {shown.map(({ place, reason }, index) => (
          <li key={`${place} ${index}`}>
            <Place place={place} />
            <ReasonLine reason={reason} />
          </li>
        ))}
      </ul>
      {restCount > 0 && (
        <MoreButton
          name={`${formatCount(restCount)}곳 더 보기`}
          className="-ml-1 h-6 border-t-0 px-0"
          onMore={() => setIsAll(true)}
        />
      )}
    </>
  );
};

/** 조각이 `inline-block`이라 줄은 빗금 뒤에서 꺾이고, 한 줄보다 긴 조각만 안에서 꺾인다. */
const Place = ({ place }: Pick<PlaceWithReason, "place">) => (
  <p className="font-mono text-value-small text-ink-body">
    {splitAfterSlashes(place).map((piece, index) => (
      <span
        key={`${piece} ${index}`}
        className="inline-block max-w-full wrap-anywhere"
      >
        {piece}
      </span>
    ))}
  </p>
);

const ReasonLine = ({ reason }: { reason: PlaceReason }) => {
  switch (reason.kind) {
    case "found":
      return <p className="wrap-anywhere text-ink">{reason.text}</p>;
    case "none":
      return <p className="text-ink-mute">까닭 기록 없음</p>;
    case "waiting":
      return (
        <p className="flex h-4 items-center">
          <Skeleton width={200} />
        </p>
      );
    case "failed":
      return <p className="text-ink-mute">{REASON_FAILED}</p>;
    case "all-failed":
      return null;
  }
};
