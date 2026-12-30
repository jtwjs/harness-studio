import { Disclosure } from "@/shared/ui/disclosure";
import { type StatusKind, StatusMark } from "@/shared/ui/status-mark";

interface GroupRowProps {
  columnCount: number;
  kind: StatusKind;
  name: string;
  count: string;
  reason: string;
  isOpen: boolean;
  onToggle: () => void;
}

export const GroupRow = ({
  columnCount,
  kind,
  name,
  count,
  reason,
  isOpen,
  onToggle,
}: GroupRowProps) => (
  <tr className="last:*:border-b-0">
    <td colSpan={columnCount} className="border-b border-line p-0">
      <Disclosure
        aria-expanded={isOpen}
        onClick={onToggle}
        className="sticky left-0 w-[100cqi] px-2 wide:px-3"
      >
        <StatusMark kind={kind} className="text-label font-semibold">
          {name}
        </StatusMark>
        <span className="font-mono text-value-small">{count}</span>
        <span className="min-w-0 truncate">{reason}</span>
      </Disclosure>
    </td>
  </tr>
);
