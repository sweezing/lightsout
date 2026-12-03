"use client";

//feature 5 - shown when a card is withheld for a crisis indicator, and from
//the "need to talk to someone?" link at any time.

import { useEffect, useRef, useState } from "react";

import { useDialog } from "@/hooks/useDialog";
import { fetchResources } from "@/lib/api";
import type { SupportResource } from "@/lib/types";

type Props = {
  message: string | null;
  resources: SupportResource[] | null;
  onClose: () => void;
};

export default function SupportPanel({ message, resources, onClose }: Props) {
  const [list, setList] = useState<SupportResource[]>(resources ?? []);
  const sheet = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!resources) fetchResources().then(setList);
  }, [resources]);

  useDialog(sheet, onClose); //focus stays inside, Escape closes, focus returns

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        ref={sheet}
        className="sheet support"
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-title"
        aria-describedby="support-note"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="support-title" className="sheet-title" tabIndex={-1} data-autofocus>
          {message ? "Hey. We read that." : "You don't have to wait until morning"}
        </h2>
        <p id="support-note" className="sheet-note">
          {message ??
            "If tonight feels like too much, talking to a real person helps. These are free and confidential."}
        </p>

        <ul className="resources">
          {list.map((r) => (
            <li key={r.name}>
              <span className="resource-region">{r.region}</span>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer">
                  {r.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <strong>{r.name}</strong>
              )}
              <span className="resource-detail">{r.detail}</span>
            </li>
          ))}
        </ul>

        <div className="sheet-actions">
          <button className="button primary" onClick={onClose}>Back to the cards</button>
        </div>
      </section>
    </div>
  );
}
