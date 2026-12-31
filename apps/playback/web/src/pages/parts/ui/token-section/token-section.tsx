import { cn } from "@/shared/lib/cn";
import { PlaybackLogo } from "@/shared/ui/playback-logo";

import { COLOR_SAMPLES, TEXT_SAMPLES } from "../../config/token-samples";
import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";

export const TokenSection = () => (
  <PartSection title="색과 글자">
    <PartSample name="색">
      <ul className="flex flex-wrap gap-3">
        {COLOR_SAMPLES.map(({ name, className }) => (
          <li key={name} className="flex w-30 flex-col gap-1">
            <span
              className={cn(
                "h-8 rounded-lg border border-line-strong",
                className,
              )}
            />
            <span className="font-mono text-value-small">{name}</span>
          </li>
        ))}
      </ul>
    </PartSample>
    <PartSample name="글자">
      <ul className="flex flex-col gap-2">
        {TEXT_SAMPLES.map(({ name, className }) => (
          <li key={name} className="flex items-baseline gap-4">
            <span className="w-24 shrink-0 font-mono text-value-small text-ink-mute">
              {name}
            </span>
            <span className={cn("text-ink", className)}>
              막힌 명령 1,284 name-guard
            </span>
          </li>
        ))}
      </ul>
    </PartSample>
    <PartSample name="PlaybackLogo">
      <div className="flex gap-4">
        <PlaybackLogo className="text-ink" />
        <PlaybackLogo className="text-ink-mute" />
      </div>
    </PartSample>
  </PartSection>
);
