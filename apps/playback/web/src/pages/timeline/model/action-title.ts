import { toolKindOf, toolWordOf } from "@/entities/day";
import type { ActionWords, DayAction } from "@/shared/api";

import type { Answer } from "./use-action-text.ts";

type Titled = Pick<DayAction, "tool" | "targetName">;
type Described = Pick<ActionWords, "description">;

const TARGET_KINDS = new Set(["read", "edit"]);

const targetTitle = ({ tool, targetName }: Titled) =>
  targetName !== null && TARGET_KINDS.has(toolKindOf(tool))
    ? `${toolWordOf(tool)} · ${targetName}`
    : null;

/** 설명을 기다리는 동안은 `null`이다. */
export const detailTitle = (
  action: Titled,
  text: Answer<Described>,
): string | null => {
  const title = targetTitle(action);
  if (title !== null) return title;
  if (text.state === "waiting") return null;

  const description = text.state === "received" ? text.data.description : null;

  return description ?? toolWordOf(action.tool);
};

/** 제목만으로 무엇을 했는지 모르면 원문을 펴 둔다. */
export const isSourceOpenAtFirst = (
  action: Titled,
  { description }: Described,
): boolean => targetTitle(action) === null && description === null;
