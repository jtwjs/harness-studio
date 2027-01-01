import {
  type ActionSource,
  cutNoteOf,
  type Piece,
  readPathWords,
} from "@/entities/rule";
import { BlockFrame } from "@/shared/ui/text-block";

/** 접고 펴는 것은 부르는 쪽이 맡고, 여기서는 모두 보인다. */
export const SourceAction = ({ source }: { source: ActionSource }) => {
  switch (source.kind) {
    case "command":
      return <WholePiece piece={source.command} />;
    case "path":
      return <WholeText text={readPathWords(source)} />;
    case "write":
      return (
        <>
          <WholeText text={source.path} />
          <WholePiece piece={source.content} />
        </>
      );
    case "edit":
      return (
        <>
          <WholeText text={source.path} />
          <WholePiece label="고치기 전" piece={source.before} />
          <WholePiece label="고친 뒤" piece={source.after} />
        </>
      );
    case "input":
      return (
        <>
          {source.path !== null && <WholeText text={source.path} />}
          <WholePiece piece={source.input} />
        </>
      );
  }
};

const WholePiece = ({ piece, label }: { piece: Piece; label?: string }) => (
  <WholeText label={label} text={piece.text} cutNote={cutNoteOf(piece)} />
);

const WholeText = ({
  text,
  label,
  cutNote,
}: {
  text: string;
  label?: string;
  cutNote?: string;
}) => (
  <BlockFrame label={label}>
    <code className="block font-mono text-value wrap-anywhere whitespace-pre-wrap text-ink">
      {text}
    </code>
    {cutNote && <p className="text-label text-ink-mute">{cutNote}</p>}
  </BlockFrame>
);
