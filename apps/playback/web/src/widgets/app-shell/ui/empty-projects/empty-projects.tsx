import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";

import { readFolders } from "../../model/read-folders";
import { UnreadFolderList } from "../unread-folder-list";

export const EmptyProjects = () => {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(ruleQueries.status());
  const { items, unread } = readFolders(data);

  const readAgain = () => {
    void queryClient.resetQueries({ queryKey: ruleQueries.status().queryKey });
    void queryClient.resetQueries({
      queryKey: dayQueries.projects().queryKey,
    });
  };
  const readButton = <Button onClick={readAgain}>다시 읽기</Button>;

  return items.length === 0 ? (
    <Message
      place="page"
      title="아직 읽은 폴더가 없다"
      lines={["하나만 찾아도 그 기록에서 아는 것은 보인다."]}
      action={
        <div className="flex flex-col items-start gap-4">
          <UnreadFolderList folders={unread} />
          {readButton}
        </div>
      }
    />
  ) : (
    <Message
      place="page"
      title="읽은 기록에 프로젝트가 없다"
      lines={items.map(({ name, path }) => `${name} ${path}`)}
      action={readButton}
    />
  );
};
