import type { LiveStatus } from "@/lib/types";

import LiveBadge from "./LiveBadge";

export type View = "feed" | "canvas";

type Props = {
  view: View;
  live: LiveStatus;
  onView: (v: View) => void;
  onSupport: () => void;
};

export default function TopBar({ view, live, onView, onSupport }: Props) {
  return (
    <header className="topbar">
      <h1 className="brand">
        <span className="brand-dot" aria-hidden />
        Lights Out
      </h1>
      <LiveBadge status={live} />
      <div className="view-switch" role="group" aria-label="How to read the cards">
        <button aria-pressed={view === "feed"} onClick={() => onView("feed")}>
          Feed
        </button>
        <button aria-pressed={view === "canvas"} onClick={() => onView("canvas")}>
          Canvas
        </button>
      </div>
      <button className="link-button help-link" aria-label="Need to talk to someone?" onClick={onSupport}>
        <span className="label-long">Need to talk to someone?</span>
        <span className="label-short">Support</span>
      </button>
    </header>
  );
}
