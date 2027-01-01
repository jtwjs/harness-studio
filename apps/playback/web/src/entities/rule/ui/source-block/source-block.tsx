import { FoldedBlock } from "@/shared/ui/folded-block";
import { TextBlock } from "@/shared/ui/text-block";

import {
  type ActionSource,
  cutNoteOf,
  type Piece,
  readPathWords,
  sizeOf,
} from "../../model/source-words";

const TEXT_LABELS = {
  expandLabel: (restCount: number) => `나머지 ${restCount}줄 보기`,
  collapseLabel: "접기",
};

interface SourceBlockProps {
  source: ActionSource;
  toolWord: string;
}

/** 한 행동의 원문이다. 쓰거나 고친 내용은 접어 둔다. */
export const SourceBlock = ({ source, toolWord }: SourceBlockProps) => {
  switch (source.kind) {
    case "command":
      return <PieceText label={toolWord} piece={source.command} />;
    case "path":
      return (
        <TextBlock
          label={toolWord}
          text={readPathWords(source)}
          {...TEXT_LABELS}
        />
      );
    case "write":
      return (
        <FoldedBlock
          label={toolWord}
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
          label={toolWord}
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
          label={toolWord}
          summary={source.path ?? undefined}
          expandLabel={`도구에 준 값 보기 · ${sizeOf(source.input)}`}
          collapseLabel="도구에 준 값 접기"
        >
          <PieceText piece={source.input} />
        </FoldedBlock>
      );
  }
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
