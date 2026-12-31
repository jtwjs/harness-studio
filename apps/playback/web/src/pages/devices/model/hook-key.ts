import type { RuleRow } from "@/shared/api";

/** 주소에서 훅의 줄을 가리키는 값이다. 규칙의 줄이면 `null`이다. */
export const hookKeyOf = ({
  kind,
  id,
}: Pick<RuleRow, "kind" | "id">): string | null => {
  switch (kind) {
    case "hook":
      return id;
    case "hook-outside":
      return "~outside";
    case "hook-unknown":
      return "~unknown";
    case "rule":
      return null;
  }
};
