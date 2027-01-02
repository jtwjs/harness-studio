import { Skeleton } from "@/shared/ui/skeleton";

/** 받는 동안 이름과 폴더의 막대 폭(px)이다. */
const PENDING_BARS = [
  { name: 90, folder: 140 },
  { name: 110, folder: 160 },
  { name: 80, folder: 130 },
  { name: 120, folder: 170 },
];

interface PendingPickRowsProps {
  /** 표의 열 수다. */
  columns: number;
}

/** 프로젝트를 찾는 동안 표의 줄이다. */
export const PendingPickRows = ({ columns }: PendingPickRowsProps) =>
  PENDING_BARS.map(({ name, folder }) => (
    <tr key={name}>
      <td colSpan={columns} className="h-12 border-b border-line">
        <div className="flex items-center gap-3">
          <span aria-hidden className="size-8 rounded-lg bg-line" />
          <span className="flex flex-col gap-1.5">
            <Skeleton width={name} />
            <Skeleton width={folder} className="h-2" />
          </span>
        </div>
      </td>
    </tr>
  ));
