import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { dayAt, formatMoment } from "@/entities/day";
import { formatCount } from "@/shared/lib/format-count";

import {
  type RuleVerdict,
  VERDICTS_PER_GROUP,
} from "../../model/rule-verdicts";
import { sceneWorkName } from "../../model/scene-words";
import { MoreButton } from "../more-button";

interface VerdictGroupProps {
  title: string;
  verdicts: RuleVerdict[];
  /** 줄마다 트랙과 위반한 자리를 둔다. */
  hasPlaces: boolean;
}

export const VerdictGroup = ({
  title,
  verdicts,
  hasPlaces,
}: VerdictGroupProps) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? verdicts : verdicts.slice(0, VERDICTS_PER_GROUP);
  const restCount = verdicts.length - shown.length;

  return (
    <section className="border-t border-line text-label">
      <div className="flex min-h-9 items-center gap-2 px-4">
        <h3 className="text-heading text-ink">{title}</h3>
        <span className="font-mono text-value-small text-ink-mute">
          {formatCount(verdicts.length)}
        </span>
      </div>
      <ul aria-label={title} className="flex flex-col gap-1 px-4 pb-3">
        {shown.map((verdict, index) => (
          <li key={`${verdict.at} ${index}`}>
            <VerdictHead verdict={verdict} hasTrack={hasPlaces} />
            {hasPlaces && <Places places={verdict.places} />}
          </li>
        ))}
      </ul>
      {restCount > 0 && (
        <MoreButton
          name={`${formatCount(restCount)}번 더 보기`}
          onMore={() => setIsAll(true)}
        />
      )}
    </section>
  );
};

interface VerdictHeadProps {
  verdict: RuleVerdict;
  hasTrack: boolean;
}

const VerdictHead = ({ verdict, hasTrack }: VerdictHeadProps) => {
  const { at, project, work } = verdict;
  const atMs = Date.parse(at);
  const workName = sceneWorkName(verdict);

  return (
    <div className="flex min-h-5 items-baseline gap-2">
      <span className="shrink-0 font-mono text-value-small text-ink-mute">
        {formatMoment(atMs)}
      </span>
      {project === null || work === null ? (
        <span className="min-w-0 wrap-anywhere">{workName}</span>
      ) : (
        <Link
          to="/p/$project/timeline"
          params={{ project }}
          search={{ day: dayAt(atMs), work: work.key }}
          className="min-w-0 wrap-anywhere text-ink underline decoration-1 underline-offset-3 hover:decoration-2"
        >
          {workName}
        </Link>
      )}
      {hasTrack && work?.track && (
        <span className="ml-auto shrink-0 text-ink-mute">{work.track}</span>
      )}
    </div>
  );
};

const Places = ({ places }: Pick<RuleVerdict, "places">) =>
  places.length === 0 ? (
    <p className="text-ink-mute">자리 기록 없음</p>
  ) : (
    <ul aria-label="위반한 자리">
      {places.map((place, index) => (
        <li
          key={`${place} ${index}`}
          className="font-mono text-value-small wrap-anywhere text-ink-body"
        >
          {place}
        </li>
      ))}
    </ul>
  );
