import { cn } from "@/shared/lib/cn";

interface PlaybackLogoProps {
  className?: string;
}

export const PlaybackLogo = ({ className }: PlaybackLogoProps) => (
  <svg
    viewBox="0 0 20 20"
    aria-hidden="true"
    className={cn("size-5 shrink-0", className)}
  >
    <path
      d="M4 19V7A4.75 4.75 0 0 1 8.75 2.25H11.25A4.75 4.75 0 0 1 11.25 11.75H10"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
    />
    <path d="M7.25 11.75L11.5 8.6V14.9Z" fill="currentColor" />
  </svg>
);
