"use client";

//state for the shared spatial canvas (feature 2).
//
//- camera (centre + zoom) and the size of the surface
//- cards loaded for the area around the screen, fetched by bounding box
//- cards far outside the view are forgotten, so memory stays bounded
//- `watchBox`: the area the live socket should watch, updated after the
//camera settles (debounced), so panning does not flood the server

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchViewport } from "@/lib/api";
import { Camera, Size, clampCamera, contains, covers, visibleBBox } from "@/lib/camera";
import type { BBox, Card } from "@/lib/types";

export const HOME: Camera = { x: 0, y: 0, zoom: 1 };

const FETCH_MARGIN = 1.6; //load a bit beyond the screen so panning feels instant
const KEEP_MARGIN = 4; //forget cards far outside the view
const MAX_CARDS_IN_MEMORY = 2000;
const SETTLE_MS = 180;
const PAN_STEP = 120; //screen pixels per arrow key press
const PHONE_WIDTH = 640;

export function useCanvas(active: boolean) {
  const [camera, setCamera] = useState<Camera>(HOME);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [cards, setCards] = useState<Map<string, Card>>(() => new Map());
  const [loaded, setLoaded] = useState(false);
  const [watchBox, setWatchBox] = useState<BBox | null>(null);

  const cameraRef = useRef(camera);
  const sizeRef = useRef(size);
  cameraRef.current = camera;
  sizeRef.current = size;
  const fetchedRef = useRef<BBox | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const add = useCallback((incoming: Card[]) => {
    if (!incoming.length) return;
    setCards((prev) => {
      const next = new Map(prev);
      for (const c of incoming) next.set(c.id, c);
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setCards((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const prune = useCallback(() => {
    const keep = visibleBBox(cameraRef.current, sizeRef.current, KEEP_MARGIN);
    setCards((prev) => {
      let next: Map<string, Card> | null = null;
      for (const [id, c] of prev) {
        if (!contains(keep, c.x, c.y)) (next ??= new Map(prev)).delete(id);
      }
      const out = next ?? prev;
      if (out.size <= MAX_CARDS_IN_MEMORY) return out;
      return new Map([...out].slice(out.size - MAX_CARDS_IN_MEMORY));
    });
  }, []);

  /** fetch what is around the screen. skipped if it is already loaded, unless forced. */
  const load = useCallback(
    async (force = false) => {
      const cam = cameraRef.current;
      const s = sizeRef.current;
      if (!s.w) return;
      const want = visibleBBox(cam, s, 1.05);
      if (!force && fetchedRef.current && covers(fetchedRef.current, want)) return;
      const box = visibleBBox(cam, s, FETCH_MARGIN);
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const got = await fetchViewport(box, ctrl.signal);
        fetchedRef.current = box;
        add(got);
        prune();
      } catch (e) {
        if ((e as Error).name !== "AbortError") console.warn(e);
      } finally {
        setLoaded(true);
      }
    },
    [add, prune],
  );

  //coming back to the canvas: forget what was loaded so it refetches.
  useEffect(() => {
    if (active) fetchedRef.current = null;
  }, [active]);

  //phones see a narrow slice of the canvas; start a little zoomed out there.
  const sizedOnce = useRef(false);
  useEffect(() => {
    if (!size.w || sizedOnce.current) return;
    sizedOnce.current = true;
    if (size.w < PHONE_WIDTH) setCamera((c) => clampCamera({ ...c, zoom: 0.75 }));
  }, [size]);

  //after the camera settles: fetch what is visible and move the watched area.
  useEffect(() => {
    if (!active || !size.w) return;
    const t = setTimeout(() => {
      load();
      setWatchBox(visibleBBox(camera, size, FETCH_MARGIN));
    }, SETTLE_MS);
    return () => clearTimeout(t);
  }, [active, camera, size, load]);

  //---- camera controls shared by the buttons and the keyboard
  /** move by a number of screen pixels, whatever the zoom. */
  const pan = useCallback((dx: number, dy: number) => {
    setCamera((c) => clampCamera({ ...c, x: c.x + (dx * PAN_STEP) / c.zoom, y: c.y + (dy * PAN_STEP) / c.zoom }));
  }, []);
  const zoomBy = useCallback((factor: number) => {
    setCamera((c) => clampCamera({ ...c, zoom: c.zoom * factor }));
  }, []);
  const goHome = useCallback(() => setCamera(HOME), []);

  //only the cards on (or just around) the screen are rendered.
  const visible = visibleBBox(camera, size, 1.2);
  const shown = active ? [...cards.values()].filter((c) => contains(visible, c.x, c.y)) : [];

  return {
    camera,
    setCamera,
    setSize,
    shown,
    loaded,
    watchBox,
    add,
    remove,
    reload: () => load(true),
    pan,
    zoomBy,
    goHome,
  };
}
