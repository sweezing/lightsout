"use client";

//state for the Pinterest-style feed (the default view).
//
//- a per-visit shuffle seed, so the order is random but stable while scrolling
//- paged loading for infinite scroll
//- a "just now" list for cards that arrive live while the page is open
//- a set of every id already shown, so a card never appears twice

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchFeed, fetchLatest } from "@/lib/api";
import type { Card } from "@/lib/types";

const JUST_NOW_MAX = 60;

function randomSeed() {
  return Math.random().toString(36).slice(2, 12);
}

export function useFeed(active: boolean) {
  const [seed] = useState(randomSeed);
  const [items, setItems] = useState<Card[]>([]);
  const [justNow, setJustNow] = useState<Card[]>([]);
  const [offset, setOffset] = useState<number | null>(0); //null: no more pages
  const [loading, setLoading] = useState(false);
  const seenRef = useRef(new Set<string>());
  const openedAt = useRef(Date.now());

  const loadMore = useCallback(async () => {
    if (loading || offset === null) return;
    setLoading(true);
    try {
      const page = await fetchFeed(seed, offset);
      const unseen = page.cards.filter((c) => !seenRef.current.has(c.id));
      unseen.forEach((c) => seenRef.current.add(c.id));
      setItems((prev) => [...prev, ...unseen]);
      setOffset(page.next_offset);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, [loading, offset, seed]);

  //first page as soon as the feed is on screen.
  useEffect(() => {
    if (active && items.length === 0 && offset === 0) loadMore();
  }, [active, items.length, offset, loadMore]);

  /** cards that arrived live. returns only the ones this page has never shown. */
  const pushLive = useCallback((incoming: Card[]): Card[] => {
    const brandNew = incoming.filter((c) => !seenRef.current.has(c.id));
    if (!brandNew.length) return brandNew;
    brandNew.forEach((c) => seenRef.current.add(c.id));
    setJustNow((prev) => [...brandNew, ...prev].slice(0, JUST_NOW_MAX));
    return brandNew;
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((c) => c.id !== id));
    setJustNow((prev) => prev.filter((c) => c.id !== id));
  }, []);

  /** after the live socket was down: cards posted since the page opened. */
  const fetchMissed = useCallback(async (): Promise<Card[]> => {
    const latest = await fetchLatest();
    return latest.filter((c) => new Date(c.created_at).getTime() > openedAt.current);
  }, []);

  return {
    items,
    justNow,
    loading,
    hasMore: offset !== null,
    loadMore,
    pushLive,
    remove,
    fetchMissed,
  };
}
