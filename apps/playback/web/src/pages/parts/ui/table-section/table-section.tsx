import { useState } from "react";

import { useIsWideWindow } from "@/shared/model/wide-window";
import { Skeleton } from "@/shared/ui/skeleton";
import { SortHeader, Table, TableCell, TableRow } from "@/shared/ui/table";
import { TrendBars } from "@/shared/ui/trend-bars";

import { RULE_COLUMNS, RULE_LAYOUTS } from "../../config/rule-samples";
import { TRENDS } from "../../config/trend-samples";
import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";
import { RuleTable } from "../rule-table";

const SKELETON_ROWS = Array.from({ length: 8 }, (_, index) => index);
const ignore = () => {};

export const TableSection = () => {
  const [selectedName, setSelectedName] = useState("name-guard");
  const { columnWidths, minWidth } =
    RULE_LAYOUTS[useIsWideWindow() ? "wide" : "narrow"];

  return (
    <PartSection
      title="표"
      note="줄과 묶음의 머리는 눌린다. 열의 머리는 모양만 있고 차례를 바꾸지 않는다"
    >
      <PartSample name="상태로 묶은 목록 · 고른 줄 · 60자 이름 · 네 자리 수 · 문서 규칙">
        <RuleTable selectedName={selectedName} onSelect={setSelectedName} />
      </PartSample>
      <PartSample name="받는 동안">
        <Table
          label="받는 중"
          columnWidths={columnWidths}
          minWidth={minWidth}
          head={RULE_COLUMNS.map((column, index) => (
            <SortHeader
              key={column}
              sort={null}
              isRowHeader={index === 0}
              isNumber={index > 1}
              onSort={ignore}
            >
              {column}
            </SortHeader>
          ))}
        >
          {SKELETON_ROWS.map((row) => (
            <TableRow key={row}>
              {RULE_COLUMNS.map((column, index) => (
                <TableCell
                  key={column}
                  isRowHeader={index === 0}
                  isNumber={index > 1}
                >
                  <Skeleton width={index === 0 ? 180 : 40} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </Table>
      </PartSample>
      <div className="flex flex-wrap gap-8">
        <PartSample name="TrendBars · 값이 있음">
          <TrendBars
            days={TRENDS.nameGuard}
            step={4}
            label="최근 30일 차단 31회"
          />
        </PartSample>
        <PartSample name="TrendBars · 모두 0">
          <TrendBars
            days={TRENDS.allZero}
            step={4}
            label="최근 30일 차단 0회"
          />
        </PartSample>
        <PartSample name="TrendBars · 기록이 중간부터">
          <TrendBars
            days={TRENDS.fromMiddle}
            step={4}
            label="최근 30일 차단 12회"
          />
        </PartSample>
        <PartSample name="TrendBars · 좁은 것">
          <TrendBars
            days={TRENDS.nameGuard}
            step={2}
            label="최근 30일 차단 31회"
          />
        </PartSample>
      </div>
    </PartSection>
  );
};
