"use client";

//one live connection (feature 4) for the lifetime of the page.
//
//the handlers can change on every render; they are read through a ref, so
//the socket is opened once and never torn down because a callback changed.
//the watched area is remembered, so it is applied as soon as the client exists.

import { useCallback, useEffect, useRef, useState } from "react";

import { LiveClient } from "@/lib/live";
import type { BBox, Card, LiveStatus } from "@/lib/types";

type Handlers = {
  onCard: (c: Card) => void;
  onHidden: (id: string) => void;
  /** after a reconnect and on each 30 s poll: catch up on what was missed. */
  onResync: () => void;
};

export function useLive(handlers: Handlers) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const clientRef = useRef<LiveClient | null>(null);
  const watchRef = useRef<BBox | null>(null);

  useEffect(() => {
    const client = new LiveClient({
      onCard: (c) => handlersRef.current.onCard(c),
      onHidden: (id) => handlersRef.current.onHidden(id),
      onResync: () => handlersRef.current.onResync(),
      onStatus: setStatus,
    });
    clientRef.current = client;
    client.start();
    if (watchRef.current) client.setViewport(watchRef.current);
    return () => {
      client.stop();
      clientRef.current = null;
    };
  }, []);

  /** which part of the canvas this page wants new cards for. */
  const watch = useCallback((box: BBox) => {
    watchRef.current = box;
    clientRef.current?.setViewport(box);
  }, []);

  return { status, watch };
}
