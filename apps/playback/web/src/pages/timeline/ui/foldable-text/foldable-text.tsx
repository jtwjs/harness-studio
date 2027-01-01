import { useState } from "react";

import { cutNoteOf, type Piece } from "@/entities/rule";
import { cn } from "@/shared/lib/cn";
import { LinkButton } from "@/shared/ui/link-button";
import { BlockFrame } from "@/shared/ui/text-block";

import { useLongText } from "../../model/use-long-text";

interface FoldableTextProps {
  /** 단추가 부르는 이름이다. */
  name: string;
  piece: Piece;
  isFramed?: boolean;
}

export const FoldableText = ({
  name,
  piece,
  isFramed = false,
}: FoldableTextProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { isLong, measure } = useLongText(piece);
  const isFolded = isLong && !isExpanded;
  const cutNote = cutNoteOf(piece);

  const body = (
    <>
      <p
        ref={measure}
        className={cn(
          "text-body wrap-anywhere whitespace-pre-wrap",
          isFolded ? "line-clamp-3" : "block",
        )}
      >
        {piece.text.trimEnd()}
      </p>
      {!isFolded && cutNote && (
        <p className="text-label text-ink-mute">{cutNote}</p>
      )}
    </>
  );

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="w-full">
        {isFramed ? <BlockFrame>{body}</BlockFrame> : body}
      </div>
      {isLong && (
        <LinkButton
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(!isFramed && "-ml-1")}
        >
          {`${name} ${isExpanded ? "접기" : "펼치기"}`}
        </LinkButton>
      )}
    </div>
  );
};
