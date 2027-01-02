import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { type ReactNode, type Ref, type RefObject, useRef } from "react";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import { formatCount } from "@/shared/lib/format-count";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Chip } from "@/shared/ui/chip";
import { Dialog } from "@/shared/ui/dialog";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";
import { Skeleton } from "@/shared/ui/skeleton";

import { failureReason } from "../../model/failure-reason";
import { noPickWords, pickCounts, pickRows } from "../../model/project-picks";
import { usePickView } from "../../model/use-pick-view";
import { PickRow } from "../pick-row";

/** 받는 동안 이름과 폴더의 막대 폭(px)이다. */
const PENDING_BARS = [
  { name: 90, folder: 140 },
  { name: 110, folder: 160 },
  { name: 80, folder: 130 },
  { name: 120, folder: 170 },
];

interface ProjectPickerProps {
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ProjectPicker = ({
  fallbackFocusRef,
  open,
  onOpenChange,
}: ProjectPickerProps) => {
  const searchRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog
      title="프로젝트 추가"
      closeLabel="프로젝트 추가 닫기"
      size="wide"
      initialFocusRef={searchRef}
      fallbackFocusRef={fallbackFocusRef}
      open={open}
      onOpenChange={onOpenChange}
    >
      <PickerBody searchRef={searchRef} />
    </Dialog>
  );
};

/** 창을 닫으면 없어져, 다시 열 때 찾는 글과 누른 줄이 남지 않는다. */
const PickerBody = ({ searchRef }: { searchRef: Ref<HTMLInputElement> }) => {
  const view = usePickView();
  const { search, isAddedShown } = view.filter;
  const showAdded = (isShown: boolean) =>
    view.changeFilter({ isAddedShown: isShown });

  return (
    <>
      <p className="text-body">
        작업 기록이 있는 프로젝트만 나와요. 추가하면 왼쪽 메뉴에서 볼 수 있어요.
      </p>
      <SearchField
        ref={searchRef}
        value={search}
        onChange={(text) => view.changeFilter({ search: text })}
      />
      <AsyncBoundary
        pendingFallback={
          <>
            <ShownChoice isAddedShown={isAddedShown} onChange={showAdded} />
            <PendingTable />
          </>
        }
        rejectedFallback={({ error, reset, isRetrying }) => (
          <Message
            place="dialog"
            title="프로젝트를 찾지 못했어요"
            lines={[failureReason(error)]}
            action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
          />
        )}
      >
        <FoundProjects view={view} onShownChange={showAdded} />
      </AsyncBoundary>
    </>
  );
};

interface SearchFieldProps {
  ref: Ref<HTMLInputElement>;
  value: string;
  onChange: (text: string) => void;
}

const SearchField = ({ ref, value, onChange }: SearchFieldProps) => (
  <label className="mt-3 flex h-8 shrink-0 items-center gap-2 rounded-lg border border-line-control px-2.5 text-ink-mute outline-offset-2 outline-accent-ink focus-within:outline-2">
    <Search aria-hidden className="size-4 shrink-0 stroke-[1.5]" />
    <input
      ref={ref}
      type="text"
      aria-label="이름이나 폴더로 찾기"
      placeholder="이름이나 폴더로 찾기"
      autoComplete="off"
      spellCheck={false}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-w-0 flex-1 text-body text-ink outline-none placeholder:text-ink-mute"
    />
  </label>
);

interface ShownChoiceProps {
  isAddedShown: boolean;
  /** 받기 전에는 주지 않는다. */
  counts?: ReturnType<typeof pickCounts>;
  onChange: (isAddedShown: boolean) => void;
}

const ShownChoice = ({ isAddedShown, counts, onChange }: ShownChoiceProps) => (
  <RadioGroup.Root
    aria-label="보일 프로젝트"
    value={isAddedShown ? "added" : "not-added"}
    onValueChange={(value) => onChange(value === "added")}
    className="mt-3 mb-2 flex shrink-0 gap-2"
  >
    {[
      {
        value: "not-added",
        name: "추가 안 함",
        count: counts?.notAdded,
        isSelected: !isAddedShown,
      },
      {
        value: "added",
        name: "추가함",
        count: counts?.added,
        isSelected: isAddedShown,
      },
    ].map(({ value, name, count, isSelected }) => (
      <RadioGroup.Item key={value} value={value} asChild>
        <Chip data-selected={isSelected} className="h-7 gap-1.5 px-2.5">
          {name}
          {count !== undefined && (
            <>
              {" "}
              <span className="font-mono font-normal text-ink-body">
                {formatCount(count)}
              </span>
            </>
          )}
        </Chip>
      </RadioGroup.Item>
    ))}
  </RadioGroup.Root>
);

interface FoundProjectsProps {
  view: ReturnType<typeof usePickView>;
  onShownChange: (isAddedShown: boolean) => void;
}

const FoundProjects = ({ view, onShownChange }: FoundProjectsProps) => {
  const { data } = useSuspenseQuery(dayQueries.found());
  // 상태는 껍데기가 받고, 여기서는 받은 것을 읽기만 한다.
  const status = useQuery({ ...ruleQueries.status(), enabled: false });
  const { filter, presses, holdPressed, markSaved } = view;
  const { projects, unknownSessions } = data;
  const rows = pickRows(projects, presses, filter);

  return (
    <>
      <ShownChoice
        isAddedShown={filter.isAddedShown}
        counts={pickCounts(projects, filter.search)}
        onChange={onShownChange}
      />
      {rows.length > 0 ? (
        <PickTable label="찾은 프로젝트">
          {rows.map((row) => (
            <PickRow
              key={row.project.key}
              {...row}
              listFile={status.data?.projectListFile}
              onPress={holdPressed}
              onSaved={markSaved}
            />
          ))}
        </PickTable>
      ) : (
        <Message
          place="dialog"
          {...noPickWords(projects, filter)}
          className="min-h-0 flex-1"
        />
      )}
      {unknownSessions > 0 && (
        <p className="-mx-5 shrink-0 border-t border-line bg-surface-raised px-5 py-2.5 text-label">
          {`세션 ${formatCount(unknownSessions)}개는 폴더가 지워져 어느 프로젝트의 것인지 몰라요.`}
        </p>
      )}
    </>
  );
};

interface PickTableProps {
  label: string;
  children: ReactNode;
}

const HEAD_CELL =
  "sticky top-0 z-1 h-7 border-b border-line-strong bg-surface-overlay text-label font-medium whitespace-nowrap text-ink-mute";

const PickTable = ({ label, children }: PickTableProps) => (
  <div className="steady-scrollbar -mr-4 -ml-1 min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto px-1">
    <table
      aria-label={label}
      className="w-full table-fixed border-separate border-spacing-0"
    >
      <colgroup>
        <col />
        <col className="w-17" />
        <col className="w-21" />
        <col className="w-10" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={`${HEAD_CELL} text-left`}>
            프로젝트
          </th>
          <th scope="col" className={`${HEAD_CELL} text-right`}>
            세션
          </th>
          <th scope="col" className={`${HEAD_CELL} text-right`}>
            마지막 기록
          </th>
          <th scope="col" className={HEAD_CELL}>
            <span className="sr-only">추가하거나 빼기</span>
          </th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

const PendingTable = () => (
  <PickTable label="프로젝트를 찾는 중">
    {PENDING_BARS.map(({ name, folder }) => (
      <tr key={name}>
        <td colSpan={4} className="h-12 border-b border-line">
          <div className="flex items-center gap-3">
            <span aria-hidden className="size-8 rounded-lg bg-line" />
            <span className="flex flex-col gap-1.5">
              <Skeleton width={name} />
              <Skeleton width={folder} className="h-2" />
            </span>
          </div>
        </td>
      </tr>
    ))}
  </PickTable>
);
