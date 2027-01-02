import type { ReactNode } from "react";

import type { DashboardResponse, NoCountKey } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import { NONE_WORDS, UNREAD_RULES } from "../../config/none-words";
import { rateWords } from "../../model/rate-words";
import { shareOf } from "../../model/share-of";
import { unreadJudgedNote, verdictNotes } from "../../model/verdict-notes";
import { ShareBar } from "../share-bar";
import { UnreadMark } from "../unread-mark";

const ROOMY = "hidden @named-counts:inline";

type Totals = DashboardResponse["totals"];

interface TotalsRowProps {
  dashboard: Pick<
    DashboardResponse,
    "totals" | "days" | "firstDay" | "firstVerdictAt"
  >;
}

export const TotalsRow = ({ dashboard }: TotalsRowProps) => {
  const { worked, judged, verdicts } = dashboard.totals;

  return (
    <div
      role="group"
      aria-label="합계"
      className="@container rounded-xl border border-line bg-surface"
    >
      <div className="grid grid-cols-3 divide-x divide-line">
        <WorkedTotal worked={worked} />
        <JudgedTotal judged={judged} verdicts={verdicts} />
        <VerdictTotal verdicts={verdicts} recorded={dashboard} />
      </div>
    </div>
  );
};

const WorkedTotal = ({ worked }: Pick<Totals, "worked">) => {
  const name = "작업한 프로젝트";
  const note = "이 기간에 기록이 있는 것";
  if ("none" in worked) {
    return (
      <TotalCell name={name} note={note}>
        <MissingTotal reason={worked.none} />
      </TotalCell>
    );
  }

  const { value, added, unread } = worked;

  return (
    <TotalCell name={name} note={unread > 0 ? `${unread}개 못 읽음` : note}>
      <PartOfWhole part={value} whole={added} />
      <span aria-hidden className="flex h-2 min-w-0 items-end gap-0.5">
        {Array.from({ length: added }, (_, index) => (
          <span
            key={index}
            className={cn(
              "w-2.5 min-w-px bg-ink",
              index < value ? "h-full" : "h-px",
            )}
          />
        ))}
      </span>
    </TotalCell>
  );
};

const JudgedTotal = ({
  judged,
  verdicts,
}: Pick<Totals, "judged" | "verdicts">) => {
  const name = "판정된 규칙";
  if ("none" in judged) {
    return (
      <MissingRules
        name={name}
        none={judged.none}
        unreadNote={unreadJudgedNote(verdicts)}
      />
    );
  }

  return (
    <TotalCell
      name={name}
      note={
        <span>
          한 번이라도 판정된 것
          <span className={ROOMY}> · 같은 규칙은 한 번만</span>
        </span>
      }
    >
      <PartOfWhole part={judged.value} whole={judged.listed} />
      <ShareBar
        share={shareOf(judged.value, judged.listed)}
        fillClassName="bg-ink"
        className="min-w-0 flex-1"
      />
    </TotalCell>
  );
};

interface VerdictTotalProps extends Pick<Totals, "verdicts"> {
  recorded: Parameters<typeof verdictNotes>[1];
}

const VerdictTotal = ({ verdicts, recorded }: VerdictTotalProps) => {
  const name = "규칙 준수율";
  if ("none" in verdicts) {
    return (
      <MissingRules
        name={name}
        none={verdicts.none}
        unreadNote={UNREAD_RULES}
      />
    );
  }

  const { kept, violated } = verdicts;
  const { rate, counts } = rateWords({ kept, violated });
  const { roomy, tight } = verdictNotes(verdicts, recorded);

  return (
    <TotalCell
      name={name}
      note={
        <>
          {counts && (
            <span className={cn("font-mono text-value-small", ROOMY)}>
              {counts}
            </span>
          )}
          <span className={ROOMY}>{roomy}</span>
          <span className="@named-counts:hidden">{tight}</span>
        </>
      }
    >
      <span className="font-mono text-figure text-ink">{rate}</span>
      <ShareBar
        share={shareOf(kept, kept + violated)}
        fillClassName="bg-device-rule"
        className="min-w-0 flex-1"
      />
    </TotalCell>
  );
};

interface MissingRulesProps {
  name: string;
  none: "no-record" | "unreadable";
  /** 못 읽었을 때만 쓴다. */
  unreadNote: string;
}

const MissingRules = ({ name, none, unreadNote }: MissingRulesProps) => (
  <TotalCell name={name} note={none === "unreadable" ? unreadNote : undefined}>
    <MissingTotal reason={none} />
  </TotalCell>
);

const PartOfWhole = ({ part, whole }: { part: number; whole: number }) => (
  <span className="font-mono text-value-small text-ink-mute">
    <span className="text-figure text-ink">{formatCount(part)}</span>
    {`/${formatCount(whole)}`}
  </span>
);

interface TotalCellProps {
  name: string;
  /** 수의 밑에 쓰는 글이다. */
  note?: ReactNode;
  children: ReactNode;
}

const TotalCell = ({ name, note, children }: TotalCellProps) => (
  <div
    role="group"
    aria-label={name}
    className="flex min-w-0 flex-col gap-1 px-4 py-3"
  >
    <p className="text-label font-medium text-ink-body">{name}</p>
    <div className="flex h-7 items-center gap-3">{children}</div>
    <div className="flex h-4 gap-2 text-label whitespace-nowrap text-ink-mute">
      {note}
    </div>
  </div>
);

interface MissingTotalProps {
  reason: NoCountKey;
}

/** 수의 자리에 0 대신 까닭을 쓴다. */
const MissingTotal = ({ reason }: MissingTotalProps) =>
  reason === "unreadable" ? (
    <UnreadMark />
  ) : (
    <span
      role={reason === "counting" ? "status" : undefined}
      className="flex min-w-0 items-center gap-2 text-label whitespace-nowrap text-ink-mute"
    >
      <span aria-hidden className="h-2 w-24 rounded-xs bg-base-none" />
      {NONE_WORDS[reason]}
    </span>
  );
