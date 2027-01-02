import { type ReactElement, type ReactNode, useRef, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

type RootProps = {
  className: string;
  "aria-label": string | undefined;
  children: ReactNode;
};

interface RailItemProps {
  isWidened: boolean;
  icon: ReactNode;
  name: string;
  /** 줄인 메뉴에서 아이콘 대신 보이는 글이다. */
  short?: string;
  /** 줄인 메뉴에서 읽는 이름이 `name`과 다를 때만 준다. */
  shrunkName?: string;
  /** 이름이 같은 것을 가르는 윗폴더의 이름이다. */
  parentFolder?: string;
  /** 넓힌 메뉴에서는 이름 옆에, 줄인 메뉴에서는 풍선에 보인다. */
  note?: string;
  badge?: { short: string; full: string };
  className?: string;
  /** 링크나 단추 하나를 돌려준다. */
  children: (root: RootProps) => ReactElement;
}

const isCut = (element: HTMLElement | null) =>
  element !== null && element.scrollWidth > element.clientWidth;

export const RailItem = ({
  isWidened,
  icon,
  name,
  short,
  shrunkName = name,
  parentFolder,
  note,
  badge,
  className,
  children,
}: RailItemProps) => {
  const nameRef = useRef<HTMLSpanElement>(null);
  const [tipOpenedIn, setTipOpenedIn] = useState<"widened" | "shrunk" | null>(
    null,
  );
  const mode = isWidened ? "widened" : "shrunk";

  // radix-ui는 `open`이 `false`인 동안 마우스나 초점을 떼도 알리지 않는다.
  if (tipOpenedIn !== null && tipOpenedIn !== mode) setTipOpenedIn(null);

  const handleTipOpenChange = (isOpen: boolean) => {
    const isNeeded = !isWidened || isCut(nameRef.current);
    setTipOpenedIn(isOpen && isNeeded ? mode : null);
  };

  const look = isWidened
    ? {
        size: "w-48 pr-3 text-label",
        label: undefined,
        tip: <TipName parentFolder={parentFolder}>{name}</TipName>,
        content: (
          <>
            <span className="flex w-10 shrink-0 justify-center">{icon}</span>
            <span ref={nameRef} className="ml-1 min-w-0 truncate">
              {name}
            </span>
            {parentFolder && (
              <span className="ml-1.5 max-w-1/2 shrink-0 truncate font-normal opacity-70">
                {parentFolder}
              </span>
            )}
            {note && <span className="ml-auto shrink-0 pl-2">{note}</span>}
            {badge && (
              <span className="ml-auto shrink-0 pl-2">
                <span className="flex h-5 items-center rounded-md bg-rail-on px-2 font-semibold text-on-rail-on">
                  {badge.full}
                </span>
              </span>
            )}
          </>
        ),
      }
    : {
        size: "w-10 justify-center font-mono text-value-small font-semibold",
        label: [shrunkName, parentFolder].filter(Boolean).join(" "),
        tip: (
          <>
            <TipName parentFolder={parentFolder}>{shrunkName}</TipName>
            {note && <div>{note}</div>}
          </>
        ),
        content: (
          <>
            {short ?? icon}
            {badge && (
              <span className="absolute top-0.5 right-0 flex h-4 min-w-4 items-center justify-center rounded-md bg-rail-on px-1 font-sans text-label font-semibold text-on-rail-on">
                {badge.short}
              </span>
            )}
          </>
        ),
      };

  return (
    <Tooltip
      side="right"
      content={look.tip}
      open={tipOpenedIn === mode}
      onOpenChange={handleTipOpenChange}
    >
      {children({
        className: cn(
          "relative flex h-9 shrink-0 cursor-pointer items-center rounded-lg text-rail-ink transition-colors hover:bg-rail-open focus-visible:outline-rail-focus aria-expanded:bg-rail-open [&_svg]:size-4 [&_svg]:stroke-[1.5]",
          look.size,
          className,
        ),
        "aria-label": look.label,
        children: look.content,
      })}
    </Tooltip>
  );
};

interface TipNameProps extends Pick<RailItemProps, "parentFolder"> {
  children: string;
}

const TipName = ({ parentFolder, children }: TipNameProps) => (
  <div className="font-semibold text-ink">
    {children}
    {parentFolder && (
      <span className="ml-1.5 font-normal text-ink-mute">{parentFolder}</span>
    )}
  </div>
);
