import type { ProjectPick } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

interface FirstPickWordsOptions {
  recent: ProjectPick[];
  /** 찾은 프로젝트의 수다. */
  found: number;
}

export const firstPickWords = ({ recent, found }: FirstPickWordsOptions) => {
  const [first] = recent;

  return {
    text: [
      `이 컴퓨터의 작업 기록에서 프로젝트 ${formatCount(found)}개를 찾았어요.`,
      first ? "추가한 것만 읽어요." : "최근 7일에 기록이 있는 것은 없어요.",
    ].join(" "),
    addRecent:
      first && recent.length === 1
        ? `${first.name} 추가`
        : `${formatCount(recent.length)}개 모두 추가`,
    choose: `${formatCount(found)}개에서 고르기`,
  };
};
