import { Check } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ReactElement, ReactNode } from "react";

interface RadioMenuProps {
  /** 메뉴를 여는 단추다. 메뉴의 이름도 이 단추의 글에서 온다. */
  trigger: ReactElement;
  items: { id: string; content: ReactNode }[];
  selected: string;
  onSelect: (id: string) => void;
}

/** 하나만 고르고, 고르면 닫힌다. */
export const RadioMenu = ({
  trigger,
  items,
  selected,
  onSelect,
}: RadioMenuProps) => (
  <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align="start"
        sideOffset={4}
        collisionPadding={8}
        className="z-10 max-h-(--radix-dropdown-menu-content-available-height) max-w-(--radix-dropdown-menu-content-available-width) min-w-(--radix-dropdown-menu-trigger-width) overflow-y-auto rounded-xl border border-line-strong bg-surface-overlay py-1 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
      >
        <DropdownMenu.RadioGroup value={selected} onValueChange={onSelect}>
          {items.map(({ id, content }) => (
            <DropdownMenu.RadioItem
              key={id}
              value={id}
              className="flex h-8 cursor-pointer items-center gap-2 px-3 text-body focus-inset transition-colors data-highlighted:bg-line"
            >
              <span className="size-3 shrink-0">
                <DropdownMenu.ItemIndicator asChild>
                  <Check className="size-3 text-ink" />
                </DropdownMenu.ItemIndicator>
              </span>
              {content}
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
);
