import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { LinkButton } from "@/shared/ui/link-button";
import { BlockFrame } from "@/shared/ui/text-block";

import { cutNoteOf, type Piece } from "../../model/source-words";
import { useLongText } from "../../model/use-long-text";

interface FoldableTextProps {
  /** 단추가 부르는 이름이다. */
  name: string;
  piece: Piece;
  /** 문장이면 화면 글꼴, 명령이면 고정폭이다. */
  isProse?: boolean;
}

/** 길면 화면의 세 줄까지만 보인다. */
export const FoldableText = ({
  name,
  piece,
  isProse = false,
}: FoldableTextProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { isLong, measure } = useLongText(piece);
  const isFolded = isLong && !isExpanded;
  const cutNote = cutNoteOf(piece);
  const Text = isProse ? "p" : "code";

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="w-full">
        <BlockFrame>
          <Text
            ref={measure}
            className={cn(
              "wrap-anywhere whitespace-pre-wrap",
              isFolded ? "line-clamp-3" : "block",
              isProse ? "text-body" : "font-mono text-value text-ink",
            )}
          >
            {piece.text.trimEnd()}
          </Text>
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
