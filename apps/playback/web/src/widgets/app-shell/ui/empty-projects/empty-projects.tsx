import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";

import { readFolders } from "../../model/read-folders";
import { useShellWindows } from "../../model/shell-windows";
import { BodyGuide } from "../body-guide";
import { UnreadFolderList } from "../unread-folder-list";

/** 찾은 프로젝트도 없을 때의 본문이다. */
export const EmptyProjects = () => {
  const queryClient = useQueryClient();
  const { openFolders } = useShellWindows();
  const { data } = useSuspenseQuery(ruleQueries.status());
  const { items, unread } = readFolders(data);

  const readAgain = () => {
    void queryClient.resetQueries({ queryKey: ruleQueries.status().queryKey });
    void queryClient.resetQueries({
      queryKey: dayQueries.projects().queryKey,
    });
  };

  return items.length === 0 ? (
    <Message
      place="page"
      title="아직 읽은 폴더가 없다"
      lines={["하나만 찾아도 그 기록에서 아는 것은 보인다."]}
      action={
        <div className="flex flex-col items-start gap-4">
          <UnreadFolderList folders={unread} />
          <Button onClick={readAgain}>다시 읽기</Button>
        </div>
      }
    />
  ) : (
    <BodyGuide
      look="card"
      title="프로젝트를 찾지 못했어요"
      text="이 컴퓨터에 작업 기록이 없어요. 기록을 찾은 폴더를 확인해 주세요."
    >
      <div>
        <Button onClick={openFolders}>기록 폴더 보기</Button>
      </div>
    </BodyGuide>
  );
};
