import { useState } from "react";

import { useTheme } from "@/shared/model/theme";
import { Chip } from "@/shared/ui/chip";

import { SHELL_VIEWS, type ShellHash } from "../../config/shell-samples";
import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";

const WINDOW_WIDTHS = [1440, 720];

export const ShellSection = () => {
  const [hash, setHash] = useState<ShellHash>("#shell");
  const { theme } = useTheme();

  return (
    <PartSection title="껍데기" note="고른 모습을 두 폭의 창에서 보인다">
      <div className="flex gap-2">
        {SHELL_VIEWS.map((view) => (
          <Chip
            key={view.hash}
            aria-pressed={view.hash === hash}
            onClick={() => setHash(view.hash)}
          >
            {view.name}
          </Chip>
        ))}
      </div>
      {WINDOW_WIDTHS.map((width) => (
        <PartSample key={width} name={`AppShell · ${width}px`}>
          <div className="overflow-x-auto">
            <iframe
              key={`${hash} ${theme}`}
              title={`${width}px 창의 껍데기`}
              src={`/parts${hash}`}
              width={width}
              height={640}
              className="block border border-line-strong"
            />
          </div>
        </PartSample>
      ))}
    </PartSection>
  );
};
