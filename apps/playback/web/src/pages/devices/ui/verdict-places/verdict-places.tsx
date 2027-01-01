import { useState } from "react";

import { formatCount } from "@/shared/lib/format-count";

import {
  PLACES_PER_VERDICT,
  type RuleVerdict,
  splitAfterSlashes,
} from "../../model/rule-verdicts";
import { MoreButton } from "../more-button";

export const VerdictPlaces = ({ places }: Pick<RuleVerdict, "places">) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? places : places.slice(0, PLACES_PER_VERDICT);
  const restCount = places.length - shown.length;

  if (places.length === 0) {
    return <p className="text-ink-mute">자리 기록 없음</p>;
  }

  return (
    <>
      <ul aria-label="위반한 자리">
        {shown.map((place, index) => (
          <Place key={`${place} ${index}`} place={place} />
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

interface PlaceProps {
  place: string;
}

/** 조각이 `inline-block`이라 줄은 빗금 뒤에서 꺾이고, 한 줄보다 긴 조각만 안에서 꺾인다. */
const Place = ({ place }: PlaceProps) => (
  <li className="font-mono text-value-small text-ink-body">
    {splitAfterSlashes(place).map((piece, index) => (
      <span
        key={`${piece} ${index}`}
        className="inline-block max-w-full wrap-anywhere"
      >
        {piece}
      </span>
    ))}
  </li>
);
