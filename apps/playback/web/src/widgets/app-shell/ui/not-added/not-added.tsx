import type { ProjectPick } from "@/shared/api";

import { AddOrChoose } from "../add-or-choose";
import { BodyGuide } from "../body-guide";

/** 주소의 프로젝트를 찾았지만 추가하지 않았을 때의 본문이다. */
export const NotAdded = ({ project }: { project: ProjectPick }) => (
  <BodyGuide
    look="plain"
    title="추가하지 않은 프로젝트예요"
    text={`${project.name}의 기록은 그대로 있어요. 추가하면 이 화면이 열려요.`}
  >
    <AddOrChoose
      added={{ label: `${project.name} 추가`, projects: [project] }}
      chooseLabel="다른 프로젝트 고르기"
    />
  </BodyGuide>
);
