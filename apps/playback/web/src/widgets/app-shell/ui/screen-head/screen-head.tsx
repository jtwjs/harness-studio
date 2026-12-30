import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/skeleton";

import { openInApp } from "../../lib/open-in-app";
import type { ScreenTab } from "../../model/shell-link";

interface ScreenHeadProps {
  /** 아직 받지 못했으면 `null`이다. */
  title: string | null;
  tabs: ScreenTab[];
  children?: ReactNode;
  onTabOpen: (key: string) => void;
}

export const ScreenHead = ({
  title,
  tabs,
  children,
  onTabOpen,
}: ScreenHeadProps) => (
  <header className="flex shrink-0 flex-wrap border-b border-line-control bg-base-head px-4 wide:flex-nowrap wide:px-6">
    <h1 className="h-10.75 min-w-0 grow basis-1 truncate pt-3.25 text-title text-ink wide:grow-0 wide:basis-auto">
      {title ?? (
        <>
          <span className="sr-only">프로젝트를 받는 중</span>
          <Skeleton width={120} className="bg-line-strong" />
        </>
      )}
    </h1>
    {tabs.length > 0 && (
      <nav
        aria-label="화면"
        className="order-last flex h-10 w-full items-end gap-1 wide:order-none wide:ml-6 wide:h-auto wide:w-auto"
      >
        {tabs.map(({ key, ...tab }) => (
          <TabLink key={key} {...tab} onOpen={() => onTabOpen(key)} />
        ))}
      </nav>
    )}
    {children && (
      <div className="flex h-10.75 shrink-0 items-center gap-2 pt-1.5 wide:ml-auto">
        {children}
      </div>
    )}
  </header>
);

interface TabLinkProps extends Omit<ScreenTab, "key"> {
  onOpen: () => void;
}

const TabLink = ({ name, href, isCurrent, onOpen }: TabLinkProps) => (
  <a
    href={href}
    aria-current={isCurrent ? "page" : undefined}
    onClick={(event) => openInApp(event, onOpen)}
    className={cn(
      "flex w-24 shrink-0 justify-center rounded-t-xl border border-b-0 text-body focus-inset",
      isCurrent
        ? "relative -mb-px h-9 border-line-control bg-canvas pt-1.75 font-semibold text-ink"
        : "h-8 border-line-strong bg-base-none pt-1 text-ink-body hover:text-ink hover:underline",
    )}
  >
    {name}
  </a>
);
