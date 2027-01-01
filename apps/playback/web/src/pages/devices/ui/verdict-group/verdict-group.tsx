import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";

import { dayAt, formatMoment } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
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
  /** 머리와 줄 사이의 자리다. */
  noteSlot?: ReactNode;
  /** 줄마다 그 아래에 두는 것이다. */
  detailOf?: (verdict: RuleVerdict) => ReactNode;
}

export const VerdictGroup = ({
  title,
  verdicts,
  noteSlot,
  detailOf,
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
      {noteSlot}
      <ul
        aria-label={title}
        className={cn("flex flex-col px-4 pb-3", detailOf ? "gap-3" : "gap-1")}
      >
        {shown.map((verdict, index) => (
          <li key={`${verdict.at} ${index}`}>
            <VerdictHead verdict={verdict} />
            {detailOf?.(verdict)}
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
}

const VerdictHead = ({ verdict }: VerdictHeadProps) => {
  const { at, project, work, branch } = verdict;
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
      {branch !== null && <BranchName name={branch} className="ml-auto" />}
    </div>
  );
};

interface BranchNameProps {
  name: string;
  className?: string;
}

/** 바깥의 `rtl`은 넘칠 때 앞을 줄이고, 안의 `ltr`은 글자와 기호의 차례를 지킨다. */
const BranchName = ({ name, className }: BranchNameProps) => (
  <span
    dir="rtl"
    title={name}
    className={cn("max-w-1/2 shrink-0 truncate text-ink-mute", className)}
  >
    <bdi dir="ltr">{name}</bdi>
  </span>
);
