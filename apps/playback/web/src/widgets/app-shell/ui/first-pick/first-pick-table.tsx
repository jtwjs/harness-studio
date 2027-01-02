import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const HEAD_CELL = "h-7 border-b border-line-strong text-label";
const SIDE_HEAD = "text-right font-medium whitespace-nowrap text-ink-mute";

interface FirstPickTableProps {
  label?: string;
  nameHead: string;
  /** 표의 줄이다. 열은 셋이다. */
  children: ReactNode;
}

export const FirstPickTable = ({
  label,
  nameHead,
  children,
}: FirstPickTableProps) => (
  <table
    aria-label={label}
    className="w-full table-fixed border-separate border-spacing-0"
  >
    <colgroup>
      <col />
      <col className="w-17" />
      <col className="w-21" />
    </colgroup>
    <thead>
      <tr>
        <th
          scope="col"
          className={cn(HEAD_CELL, "text-left font-semibold text-ink")}
        >
          {nameHead}
        </th>
        <th scope="col" className={cn(HEAD_CELL, SIDE_HEAD)}>
          세션
        </th>
        <th scope="col" className={cn(HEAD_CELL, SIDE_HEAD)}>
          마지막 기록
        </th>
      </tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
);
