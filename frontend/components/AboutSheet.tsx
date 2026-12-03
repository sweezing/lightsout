"use client";

//shown once, the first time someone opens the site.

import { useEffect } from "react";

export default function AboutSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="about-title" className="sheet-title">
          Welcome to Lights Out
        </h2>
        <p className="sheet-note">
          A quiet place for the thoughts that keep you up at night.
        </p>
        <ul className="about-list">
          <li>Read what other people are thinking right now.</li>
          <li>Write a card. No name, no account, no likes.</li>
          <li>
            Switch to Canvas to wander through them on one big shared map.
          </li>
        </ul>
        <div className="sheet-actions">
          <button className="button primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </section>
    </div>
  );
}
