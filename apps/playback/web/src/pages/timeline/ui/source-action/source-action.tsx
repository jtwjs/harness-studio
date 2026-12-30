import { useState } from "react";

import { toolWordOf } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { FoldedBlock } from "@/shared/ui/folded-block";
import { LinkButton } from "@/shared/ui/link-button";
import { BlockFrame, TextBlock } from "@/shared/ui/text-block";

import {
  type ActionSource,
  cutNoteOf,
  isLongCommand,
  type Piece,
  readPathWords,
  sizeOf,
} from "../../model/source-words";

const TEXT_LABELS = {
  expandLabel: (restCount: number) => `나머지 ${restCount}줄 보기`,
  collapseLabel: "접기",
};

interface PieceTextProps {
  piece: Piece;
  label?: string;
  isProse?: boolean;
}

const PieceText = ({ piece, label, isProse }: PieceTextProps) => (
  <TextBlock
    label={label}
    text={piece.text}
    isProse={isProse}
    cutNote={cutNoteOf(piece)}
    {...TEXT_LABELS}
  />
);

interface SourceActionProps {
  source: ActionSource;
  /** 장치가 보인 글이다. 기록에 없으면 `null`이다. */
  said: Piece | null;
}

/** 고른 막힘의 행동과 보인 글이다. 다 펼칠 수 있다. */
export const SourceAction = ({ source, said }: SourceActionProps) => (
  <>
    <ActionBody source={source} />
    {said && <PieceText piece={said} isProse />}
  </>
);

const ActionBody = ({ source }: { source: ActionSource }) => {
  const tool = toolWordOf(source.tool);

  switch (source.kind) {
    case "command":
      return <CommandText command={source.command} />;
    case "path":
      return (
        <TextBlock label={tool} text={readPathWords(source)} {...TEXT_LABELS} />
      );
    case "write":
      return (
        <FoldedBlock
          label={tool}
          summary={source.path}
          expandLabel={`내용 보기 · ${sizeOf(source.content)}`}
          collapseLabel="내용 접기"
        >
          <PieceText piece={source.content} />
        </FoldedBlock>
      );
    case "edit":
      return (
        <FoldedBlock
          label={tool}
          summary={source.path}
          expandLabel="고친 내용 보기"
          collapseLabel="고친 내용 접기"
        >
          <PieceText label="고치기 전" piece={source.before} />
          <PieceText label="고친 뒤" piece={source.after} />
        </FoldedBlock>
      );
    case "input":
      return (
        <FoldedBlock
          label={tool}
          summary={source.path ?? undefined}
          expandLabel={`도구에 준 값 보기 · ${sizeOf(source.input)}`}
          collapseLabel="도구에 준 값 접기"
        >
          <PieceText piece={source.input} />
        </FoldedBlock>
      );
  }
};

const CommandText = ({ command }: { command: Piece }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isLong = isLongCommand(command);
  const isFolded = isLong && !isExpanded;
  const cutNote = cutNoteOf(command);

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="w-full">
        <BlockFrame>
          <code
            className={cn(
              "font-mono text-value wrap-anywhere whitespace-pre-wrap text-ink",
              isFolded ? "line-clamp-3" : "block",
            )}
          >
            {command.text}
          </code>
          {!isFolded && cutNote && (
            <p className="text-label text-ink-mute">{cutNote}</p>
          )}
        </BlockFrame>
      </div>
      {isLong && (
        <LinkButton
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? "명령 접기" : "명령 펼치기"}
        </LinkButton>
      )}
    </div>
  );
};
