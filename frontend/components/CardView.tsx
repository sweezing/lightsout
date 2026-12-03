"use client";

//a single card on the canvas. no author, no likes, no counts: just the
//thought, and a quiet way to report it (feature 5: one tap, no account).

import { KeyboardEvent, memo, useEffect, useRef } from "react";

import type { Card, ReportReason } from "@/lib/types";

import { useCardMenu } from "./CardMenuContext";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "harmful", label: "Harmful or abusive" },
  { value: "personal_info", label: "Shares personal information" },
  { value: "spam", label: "Spam" },
  { value: "worried", label: "I'm worried about this person" },
  { value: "other", label: "Something else" },
];

type Props = {
  card: Card;
  fresh: boolean;
  onReport: (id: string, reason: ReportReason) => void;
  /** "canvas": positioned on the shared canvas. "feed": a pin in the Pinterest-style feed. */
  variant?: "canvas" | "feed";
  /** feed only: 1-based place in reading order and the total (-1 while more can load). */
  pos?: number;
  setSize?: number;
};

const BIG_TEXT_MAX = 70; //short thoughts get a larger type size in the feed
const TONES = 5;

/** stable 0..TONES-1 from the card id, so a card keeps its colour across visits. */
function toneOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) % TONES;
}

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "last night" : `${d} nights ago`;
}

function CardView({ card, fresh, onReport, variant = "canvas", pos, setSize }: Props) {
  const [menu, toggleMenu] = useCardMenu(card.id);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const feed = variant === "feed";
  const big = feed && !card.image && card.text.length <= BIG_TEXT_MAX;
  const when = timeAgo(card.created_at);

  //menu opened: put focus on the first reason so the keyboard can pick one.
  useEffect(() => {
    if (menu) menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [menu]);

  const closeMenu = (refocus: boolean) => {
    toggleMenu();
    if (refocus) triggerRef.current?.focus();
  };

  //arrow keys move between reasons; Escape or Tab closes and returns to the ⋯ button.
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (n: number) => items[(n + items.length) % items.length]?.focus();
    switch (e.key) {
      case "ArrowDown": go(i + 1); break;
      case "ArrowUp": go(i - 1); break;
      case "Home": go(0); break;
      case "End": go(items.length - 1); break;
      case "Escape":
      case "Tab": closeMenu(true); break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <article
      className={`card${feed ? ` card--feed tone-${toneOf(card.id)}` : ""}${fresh ? " fresh" : ""}`}
      style={feed ? undefined : { left: card.x, top: card.y }}
      data-x={feed ? undefined : card.x}
      data-y={feed ? undefined : card.y}
      data-pos={pos}
      tabIndex={feed ? 0 : undefined}
      aria-posinset={pos}
      aria-setsize={pos ? setSize : undefined}
      aria-label={`Anonymous card, ${when}`}
    >
      {card.image && (
        //eslint-disable-next-line @next/next/no-img-element
        <img className="card-image" src={card.image} alt="" loading="lazy" draggable={false} />
      )}
      <p className={`card-text${big ? " card-text--big" : ""}`}>{card.text}</p>
      <footer className="card-meta">
        <time dateTime={card.created_at}>{when}</time>
        <button
          ref={triggerRef}
          className="card-more"
          aria-label="Report this card"
          aria-haspopup="menu"
          aria-expanded={menu}
          onClick={toggleMenu}
        >
          ⋯
        </button>
      </footer>
      {menu && (
        <div
          ref={menuRef}
          className="report-menu"
          role="menu"
          aria-label="Why are you reporting this card?"
          data-no-pan
          onKeyDown={onMenuKey}
        >
          {REASONS.map((r) => (
            <button
              key={r.value}
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                closeMenu(false);
                onReport(card.id, r.value);
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default memo(CardView);
