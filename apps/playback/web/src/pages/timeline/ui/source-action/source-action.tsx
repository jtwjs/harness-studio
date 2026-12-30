import { toolWordOf } from "@/entities/day";
import { FoldedBlock } from "@/shared/ui/folded-block";
import { TextBlock } from "@/shared/ui/text-block";

import {
  type ActionSource,
  cutNoteOf,
  type Piece,
  readPathWords,
  sizeOf,
} from "../../model/source-words";
import { FoldableText } from "../foldable-text";

const TEXT_LABELS = {
  expandLabel: (restCount: number) => `나머지 ${restCount}줄 보기`,
  collapseLabel: "접기",
};

interface PieceTextProps {
  piece: Piece;
  label?: string;
}

const PieceText = ({ piece, label }: PieceTextProps) => (
  <TextBlock
    label={label}
    text={piece.text}
    cutNote={cutNoteOf(piece)}
    {...TEXT_LABELS}
  />
);

/** 행동의 원문이다. 다 펼칠 수 있다. */
export const SourceAction = ({ source }: { source: ActionSource }) => {
  const tool = toolWordOf(source.tool);

  switch (source.kind) {
    case "command":
      return <FoldableText name="명령" piece={source.command} />;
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
