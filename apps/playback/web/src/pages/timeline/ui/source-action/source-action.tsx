import { toolWordOf } from "@/entities/day";
import { type ActionSource, SourceBlock } from "@/entities/rule";

import { FoldableText } from "../foldable-text";

/** 긴 명령은 세 줄에서 접는다. 막힘이 이어진 것이 한 화면에 든다. */
export const SourceAction = ({ source }: { source: ActionSource }) =>
  source.kind === "command" ? (
    <FoldableText name="명령" piece={source.command} />
  ) : (
    <SourceBlock source={source} toolWord={toolWordOf(source.tool)} />
  );
