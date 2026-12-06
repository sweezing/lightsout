"use client";

//stretch goal: message in a bottle.
//one stranger's card washes up. the reader can open another, or leave a card
//of their own in return (it goes into the normal composer and posting flow,
//so it is screened and placed like any other card). no reply threads and no
//link between the two cards: the bottle carries no address.

import { useCallback, useEffect, useRef, useState } from "react";

import { useDialog } from "@/hooks/useDialog";
import { fetchFeed } from "@/lib/api";
import type { Card, ReportReason } from "@/lib/types";

import CardView from "./CardView";

type Props = {
  onReply: () => void;
  onReport: (id: string, reason: ReportReason) => void;
  onClose: () => void;
};

const TRIES = 4; //how many draws to make before showing a card the reader already saw here

function randomSeed() {
  return Math.random().toString(36).slice(2, 12);
}

export default function BottlePanel({ onReply, onReport, onClose }: Props) {
  const sheet = useRef<HTMLElement>(null);
  const seen = useRef(new Set<string>());
  const [card, setCard] = useState<Card | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "empty" | "error">("loading");

  useDialog(sheet, onClose); //focus stays inside, Escape closes, focus returns

  const draw = useCallback(async () => {
    setState("loading");
    try {
      let next: Card | null = null;
      for (let i = 0; i < TRIES; i++) {
        const page = await fetchFeed(randomSeed(), 0, 1);
        next = page.cards[0] ?? null;
        if (!next || !seen.current.has(next.id)) break;
      }
      if (!next) {
        setCard(null);
        setState("empty");
        return;
      }
      seen.current.add(next.id);
      setCard(next);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    draw();
  }, [draw]);

  const report = (id: string, reason: ReportReason) => {
    onReport(id, reason);
    draw(); //the reported card is hidden for this reader: wash up another one
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        ref={sheet}
        className="sheet bottle"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bottle-title"
        aria-describedby="bottle-note"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="bottle-title" className="sheet-title" tabIndex={-1} data-autofocus>
          A message in a bottle
        </h2>
        <p id="bottle-note" className="sheet-note">
          One card from a stranger, washed up tonight. You can leave one in return for someone else to find.
        </p>

        <div className="bottle-card" aria-live="polite" aria-busy={state === "loading"}>
          {state === "ready" && card && <CardView card={card} fresh={false} onReport={report} variant="feed" />}
          {state === "loading" && <p className="bottle-status">Opening the bottle…</p>}
          {state === "empty" && <p className="bottle-status">The shore is empty tonight. Yours could be the first bottle.</p>}
          {state === "error" && <p className="bottle-status">Couldn&apos;t reach the shore. Try again in a moment.</p>}
        </div>

        <div className="sheet-actions">
          <button className="button ghost" onClick={draw} disabled={state === "loading"}>
            Open another
          </button>
          <button className="button primary" onClick={onReply}>
            Leave one in return
          </button>
        </div>
      </section>
    </div>
  );
}
