import type { LiveStatus } from "@/lib/types";

//small "live" indicator in the top bar. new cards appear without a refresh.

const LABELS: Record<LiveStatus, string> = {
  live: "live",
  polling: "updating every 30 s",
  connecting: "connecting…",
};

export default function LiveBadge({ status }: { status: LiveStatus }) {
  return (
    <span className={`live live-${status}`} title="New cards appear without a refresh">
      <span className="live-dot" aria-hidden />
      {LABELS[status]}
    </span>
  );
}
