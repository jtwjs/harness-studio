import { Check } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ReactElement } from "react";

import { type StatusKind, StatusMark } from "@/shared/ui/status-mark";

type CheckMenuItem = {
  id: string;
  kind: StatusKind;
  name: string;
  count: string;
  isChecked: boolean;
};

interface CheckMenuProps {
  /** 메뉴를 여는 단추다. 메뉴의 이름도 이 단추의 글에서 온다. */
  trigger: ReactElement;
  items: CheckMenuItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: (id: string) => void;
}

const keepOpen = (event: Event) => event.preventDefault();

export const CheckMenu = ({
  trigger,
  items,
  open,
  onOpenChange,
  onToggle,
}: CheckMenuProps) => (
  <DropdownMenu.Root open={open} onOpenChange={onOpenChange}>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align="start"
        sideOffset={4}
        className="z-10 max-h-(--radix-dropdown-menu-content-available-height) w-50 overflow-y-auto rounded-xl border border-line-strong bg-surface-overlay py-1 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
      >
        {items.map(({ id, kind, name, count, isChecked }) => (
          <DropdownMenu.CheckboxItem
            key={id}
            checked={isChecked}
            onCheckedChange={() => onToggle(id)}
            onSelect={keepOpen}
            className="flex h-8 cursor-pointer items-center gap-2 px-3 text-dense focus-inset transition-colors data-highlighted:bg-line"
          >
            <span className="size-3 shrink-0">
              <DropdownMenu.ItemIndicator asChild>
                <Check className="size-3 text-ink" />
              </DropdownMenu.ItemIndicator>
            </span>
            <StatusMark kind={kind}>{name}</StatusMark>
            <span className="ml-auto font-mono text-value-small text-ink-mute">
              {count}
            </span>
          </DropdownMenu.CheckboxItem>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
);
