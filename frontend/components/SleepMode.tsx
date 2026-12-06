"use client";

//stretch goal: fall asleep mode.
//the feed scrolls by itself, slower and slower, while the screen dims. when
//the sleep timer ends the screen goes dark and scrolling stops. any tap or
//key wakes the page up again.
//
//with prefers-reduced-motion the feed does not glide: it turns one screen
//at a time, every PAGE_EVERY_MS.

import { useEffect, useRef, useState } from "react";

import { useDialog } from "@/hooks/useDialog";

export const SLEEP_CHOICES = [15, 30, 45]; //minutes

type ChooserProps = {
  onStart: (minutes: number) => void;
  onClose: () => void;
};

/** the small sheet where the reader picks a sleep timer. */
export function SleepChooser({ onStart, onClose }: ChooserProps) {
  const sheet = useRef<HTMLElement>(null);
  useDialog(sheet, onClose);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        ref={sheet}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sleep-title"
        aria-describedby="sleep-note"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="sleep-title" className="sheet-title" tabIndex={-1} data-autofocus>
          Fall asleep reading
        </h2>
        <p id="sleep-note" className="sheet-note">
          The cards will drift past on their own and the screen will slowly dim. When the timer ends, the lights go
          out. Tap anywhere to wake it up.
        </p>
        <div className="sleep-choices" role="group" aria-label="Sleep timer">
          {SLEEP_CHOICES.map((m) => (
            <button key={m} className="button ghost" onClick={() => onStart(m)}>
              {m} min
            </button>
          ))}
        </div>
        <div className="sheet-actions">
          <button className="button ghost" onClick={onClose}>Not now</button>
        </div>
      </section>
    </div>
  );
}

const MAX_DIM = 0.85; //how dark the screen gets just before the timer ends
const START_SPEED = 22; //px per second at the start
const END_SPEED = 6; //px per second just before the end
const PAGE_EVERY_MS = 25000; //reduced motion: one screen every 25 s

type Props = {
  minutes: number;
  onWake: () => void;
};

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function SleepMode({ minutes, onWake }: Props) {
  const total = minutes * 60_000;
  const [progress, setProgress] = useState(0); //0..1
  const wakeRef = useRef(onWake);
  wakeRef.current = onWake;
  const done = progress >= 1;

  //time: one tick a second is plenty for the dimming and the minutes left.
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / total);
      setProgress(p);
      if (p >= 1) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [total]);

  //scrolling: glide (or turn pages) until the timer ends or the feed runs out.
  useEffect(() => {
    if (done) return;
    const feed = document.querySelector<HTMLElement>(".feed");
    if (!feed) return;
    const start = Date.now();

    if (reducedMotion()) {
      const t = setInterval(() => feed.scrollBy({ top: feed.clientHeight * 0.8, behavior: "auto" }), PAGE_EVERY_MS);
      return () => clearInterval(t);
    }

    let raf = 0;
    let last = performance.now();
    let carry = 0; //sub-pixel remainder, so slow speeds still move
    const step = (now: number) => {
      const p = Math.min(1, (Date.now() - start) / total);
      const speed = START_SPEED + (END_SPEED - START_SPEED) * p;
      carry += (speed * (now - last)) / 1000;
      last = now;
      const whole = Math.floor(carry);
      if (whole > 0) {
        feed.scrollTop += whole;
        carry -= whole;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [done, total]);

  //any key or tap wakes the page. capture phase, so nothing underneath reacts.
  useEffect(() => {
    const wake = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      wakeRef.current();
    };
    window.addEventListener("keydown", wake, true);
    return () => window.removeEventListener("keydown", wake, true);
  }, []);

  const left = Math.max(0, Math.ceil(((1 - progress) * total) / 60_000));
  const dim = done ? 1 : MAX_DIM * progress;

  return (
    <div
      className={`sleep${done ? " sleep--done" : ""}`}
      style={{ backgroundColor: `rgba(2, 3, 8, ${dim})` }}
      onPointerDown={(e) => {
        e.preventDefault();
        onWake();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Fall asleep mode"
    >
      <p className="sleep-hint" role="status">
        {done ? "Goodnight. Tap anywhere to wake up." : `Lights out in ${left} min · tap anywhere to wake up`}
      </p>
    </div>
  );
}
