import { Skeleton } from "@/shared/ui/skeleton";

import { BodyFrame } from "../body-guide";
import { PendingPickRows } from "../pending-pick-rows";
import { FirstPickTable } from "./first-pick-table";

/** 프로젝트를 찾는 동안 `FirstPick`의 자리다. 찾은 것이 없을 수도 있어 제목과 글은 막대로 둔다. */
export const PendingFirstPick = () => (
  <BodyFrame look="card">
    <div className="flex flex-col gap-1">
      <div className="text-title">
        <Skeleton width={130} />
      </div>
      <div className="text-body">
        <Skeleton width={360} />
      </div>
    </div>
    <FirstPickTable label="프로젝트를 찾는 중" nameHead="프로젝트">
      <PendingPickRows columns={3} />
    </FirstPickTable>
    <div aria-hidden className="flex gap-2">
      <span className="h-8 w-28 rounded-lg bg-line" />
      <span className="h-8 w-28 rounded-lg bg-line" />
    </div>
  </BodyFrame>
);
