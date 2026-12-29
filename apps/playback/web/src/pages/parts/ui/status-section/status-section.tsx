import { Button } from "@/shared/ui/button";
import { LinkButton } from "@/shared/ui/link-button";
import { Message } from "@/shared/ui/message";
import { NoValue } from "@/shared/ui/no-value";
import { NoticeBand } from "@/shared/ui/notice-band";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatLines } from "@/shared/ui/stat-lines";
import { StatusMark } from "@/shared/ui/status-mark";

import { NAME_GUARD_STATS } from "../../config/rule-samples";
import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";

export const StatusSection = () => (
  <PartSection title="상태와 값">
    <PartSample name="StatusMark">
      <div className="flex flex-wrap gap-6 text-dense">
        <StatusMark kind="blocked">또 차단</StatusMark>
        <StatusMark kind="passed">성공</StatusMark>
        <StatusMark kind="estimate">추정</StatusMark>
        <StatusMark kind="running">진행 중</StatusMark>
        <StatusMark kind="neutral">행동 없음</StatusMark>
        <StatusMark kind="none">기록 없음</StatusMark>
      </div>
    </PartSample>
    <div className="flex flex-wrap gap-8">
      <PartSample name="0과 NoValue">
        <div className="flex items-baseline gap-6">
          <span className="font-mono text-value text-ink">0</span>
          <NoValue>기록 없음</NoValue>
        </div>
      </PartSample>
      <PartSample name="Skeleton">
        <div className="flex h-5 items-center gap-3">
          <Skeleton width={120} />
          <Skeleton width={40} />
        </div>
      </PartSample>
    </div>
    <PartSample name="NoticeBand">
      <NoticeBand
        notices={[
          {
            id: "unread-file",
            kind: "estimate",
            text: "규칙 기록 파일 1개를 읽지 못했다. 그 파일의 차단은 수에 없다",
          },
          {
            id: "reading",
            kind: "running",
            text: "읽는 중. 막힌 세션의 기록을 다 읽으면 목록이 한 번에 나온다",
          },
          {
            id: "no-session",
            kind: "none",
            text: "세션 기록이 없어 장면의 직후 결과와 명령의 원문을 볼 수 없다",
            action: <LinkButton>재시도</LinkButton>,
          },
        ]}
      />
    </PartSample>
    <PartSample name="Message · 화면 전체">
      <div className="rounded-xl border border-line bg-surface">
        <Message
          place="page"
          title="서버에 닿지 못했다"
          lines={["서버가 답하지 않는다. 서버를 켠 뒤 재시도를 누른다."]}
          action={<Button variant="primary">재시도</Button>}
        />
      </div>
    </PartSample>
    <div className="flex flex-wrap gap-8">
      <PartSample name="Message · 한 칸" className="w-110">
        <div className="rounded-xl border border-line bg-surface">
          <Message
            place="panel"
            title="장면을 받지 못했다"
            lines={["서버가 답하지 않는다. 위의 수는 목록에서 받은 값이다."]}
            action={<Button>재시도</Button>}
          />
        </div>
      </PartSample>
      <PartSample name="StatLines" className="w-110">
        <StatLines {...NAME_GUARD_STATS} />
      </PartSample>
    </div>
  </PartSection>
);
