"use client";

//cards that just appeared glow for a few seconds ("a light turning on").
//this keeps the set of glowing ids and clears each id after FRESH_MS.

import { useCallback, useState } from "react";

const FRESH_MS = 4000;

export function useFresh() {
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());

  const markFresh = useCallback((ids: string[]) => {
    if (!ids.length) return;
    setFresh((prev) => new Set([...prev, ...ids]));
    setTimeout(() => {
      setFresh((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    }, FRESH_MS);
  }, []);

  return { fresh, markFresh };
}
