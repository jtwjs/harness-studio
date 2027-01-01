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
}

export const FoldableText = ({ name, piece }: FoldableTextProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { isLong, measure } = useLongText(piece);
  const isFolded = isLong && !isExpanded;
  const cutNote = cutNoteOf(piece);

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="w-full">
        <BlockFrame>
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
        </BlockFrame>
      </div>
      {isLong && (
        <LinkButton
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {`${name} ${isExpanded ? "접기" : "펼치기"}`}
        </LinkButton>
      )}
    </div>
  );
};
