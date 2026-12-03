"use client";

//bottom of the screen. normally: zoom buttons (canvas only) and "Write a card".
//while placing a card on the canvas: the placing hint with its two buttons.

import { useEffect, useRef } from "react";

type Props = {
  canvas: boolean;
  placing: boolean;
  posting: boolean;
  onWrite: () => void;
  onZoom: (factor: number) => void;
  onHome: () => void;
  onPlaceInMiddle: () => void;
  onCancelPlacing: () => void;
};

export default function BottomBar(p: Props) {
  const middleRef = useRef<HTMLButtonElement>(null);

  //keyboard users land on "Put it in the middle" instead of losing focus.
  useEffect(() => {
    if (p.placing) middleRef.current?.focus();
  }, [p.placing]);

  if (p.placing) {
    return (
      <div className="placebar" role="status">
        <span>{p.posting ? "Posting…" : "Tap where your card should live."}</span>
        <div className="placebar-actions">
          <button ref={middleRef} className="button ghost" disabled={p.posting} onClick={p.onPlaceInMiddle}>
            Put it in the middle
          </button>
          <button className="button ghost" disabled={p.posting} onClick={p.onCancelPlacing}>
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <nav className="bottombar" aria-label="Controls">
      {p.canvas ? (
        <div className="zoom">
          <button aria-label="Zoom out" onClick={() => p.onZoom(0.8)}>−</button>
          <button aria-label="Back to the centre" onClick={p.onHome}>◎</button>
          <button aria-label="Zoom in" onClick={() => p.onZoom(1.25)}>+</button>
        </div>
      ) : (
        <span />
      )}
      <button className="button primary write" onClick={p.onWrite} aria-keyshortcuts="N">
        Write a card
      </button>
    </nav>
  );
}
