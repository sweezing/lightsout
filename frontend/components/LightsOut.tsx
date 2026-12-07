"use client";

//page orchestrator. two ways to read the same cards:
//
//feed    (default) Pinterest-style columns, scrolled top to bottom,
//shuffled per visit, infinite scroll.
//canvas  feature 2: the shared spatial canvas with pan and zoom.
//
//the state for each lives in its own hook (hooks/useFeed, useCanvas, useLive),
//the top and bottom bars are their own components. this component wires them
//together and owns the write flow: composer, placing a card, reports, the
//support panel and toasts, plus two quieter ways in: a message in a bottle
//and fall asleep mode (feed only).

import { useCallback, useEffect, useRef, useState } from "react";

import { useCanvas } from "@/hooks/useCanvas";
import { useFeed } from "@/hooks/useFeed";
import { useFresh } from "@/hooks/useFresh";
import { useLive } from "@/hooks/useLive";
import { postCard, reportCard } from "@/lib/api";
import { WORLD_HALF } from "@/lib/camera";
import { findFreeSpot } from "@/lib/placement";
import type { BBox, Card, PostResult, ReportReason, SupportResource } from "@/lib/types";

import BottlePanel from "./BottlePanel";
import BottomBar from "./BottomBar";
import CanvasView from "./CanvasView";
import { CardMenuProvider } from "./CardMenuContext";
import Composer, { Draft } from "./Composer";
import FeedView from "./FeedView";
import PromptBanner from "./PromptBanner";
import SleepMode, { SleepChooser } from "./SleepMode";
import SupportPanel from "./SupportPanel";
import TopBar, { View } from "./TopBar";
import AboutSheet from "./AboutSheet";

type Support = { message: string | null; resources: SupportResource[] | null };

const WHOLE_WORLD: BBox = { min_x: -WORLD_HALF, min_y: -WORLD_HALF, max_x: WORLD_HALF, max_y: WORLD_HALF };
const FEED_POST_RADIUS = 2600; //feed posts land somewhere in the busy middle of the canvas
const VIEW_KEY = "lightsout.view";
const ABOUT_KEY = "lightsout.seenAbout";
const TOAST_MS = 3500;
const EMPTY_DRAFT: Draft = { text: "", image: null };

function randomSpot() {
  const r = FEED_POST_RADIUS * Math.sqrt(Math.random());
  const a = Math.random() * Math.PI * 2;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function LightsOut() {
  const [view, setView] = useState<View>("feed");
  const viewRef = useRef(view);
  viewRef.current = view;

  const feed = useFeed(view === "feed");
  const canvas = useCanvas(view === "canvas");
  const { fresh, markFresh } = useFresh();
  const { pushLive, remove: removeFromFeed, fetchMissed } = feed;
  const { add: addToCanvas, remove: removeFromCanvas, reload: reloadCanvas, watchBox } = canvas;

  //---- write flow state
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [placeholder, setPlaceholder] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [support, setSupport] = useState<Support | null>(null);
  const [about, setAbout] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [bottleOpen, setBottleOpen] = useState(false);
  const [sleepChooser, setSleepChooser] = useState(false);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);

  //remember the reader's view choice on this device.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === "canvas" || saved === "feed") setView(saved);
    } catch {
      /*storage blocked: default view */
    }
  }, []);

  //first visit only: show the welcome sheet.
useEffect(() => {
  try {
    if (!window.localStorage.getItem(ABOUT_KEY)) setAbout(true);
  } catch {
    /*storage blocked: skip the welcome */
  }
}, []);
const closeAbout = useCallback(() => {
  setAbout(false);
  try {
    window.localStorage.setItem(ABOUT_KEY, "1");
  } catch {
    /*ignore */
  }
}, []);

  const switchView = useCallback((v: View) => {
    setView(v);
    setPlacing(false);
    setSleepMinutes(null);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      /*ignore */
    }
  }, []);

  //------------------------------------------------------------ cards in and out
  /** a card that appeared while the page is open: top of the feed + canvas. */
  const arrive = useCallback(
    (incoming: Card[]) => {
      const brandNew = pushLive(incoming);
      addToCanvas(brandNew);
      markFresh(brandNew.map((c) => c.id));
    },
    [pushLive, addToCanvas, markFresh],
  );

  const removeEverywhere = useCallback(
    (id: string) => {
      removeFromCanvas(id);
      removeFromFeed(id);
    },
    [removeFromCanvas, removeFromFeed],
  );

  const live = useLive({
    onCard: (c) => arrive([c]),
    onHidden: removeEverywhere,
    onResync: async () => {
      if (viewRef.current === "canvas") {
        reloadCanvas();
        return;
      }
      try {
        arrive(await fetchMissed());
      } catch {
        /*next poll will try again */
      }
    },
  });

  //the feed wants every new card; the canvas only the area on screen.
  const { watch } = live;
  useEffect(() => {
    if (view === "feed") watch(WHOLE_WORLD);
    else if (watchBox) watch(watchBox);
  }, [view, watchBox, watch]);

  //------------------------------------------------------------ write flow
  const openComposer = useCallback((hint: string | null = null) => {
    setPlaceholder(hint);
    setComposerError(null);
    setComposerOpen(true);
  }, []);

  const handleResult = useCallback(
    (result: PostResult) => {
      switch (result.status) {
        case "published":
          arrive([result.card]);
          setDraft(EMPTY_DRAFT);
          setComposerOpen(false);
          setToast("Your light is on.");
          if (viewRef.current === "feed") {
            document
              .querySelector(".feed")
              ?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
          }
          break;
        case "withheld":
          setDraft(EMPTY_DRAFT);
          setComposerOpen(false);
          setSupport({ message: result.detail, resources: result.resources });
          break;
        default:
          setComposerError(result.detail);
          setComposerOpen(true);
      }
    },
    [arrive],
  );

  /** findFree: the canvas picks the place, so move it off any card already there. */
  const post = useCallback(
    async (x: number, y: number, findFree = false) => {
      if (posting) return;
      setPosting(true);
      const spot = findFree ? await findFreeSpot(x, y, Boolean(draft.image)) : { x, y };
      const result = await postCard({ text: draft.text, image: draft.image, x: spot.x, y: spot.y });
      setPosting(false);
      setPlacing(false);
      handleResult(result);
    },
    [posting, draft, handleResult],
  );

  /** composer's main button. feed: post now. canvas: go on to placing. */
  const submit = useCallback(() => {
    if (viewRef.current === "feed") {
      const spot = randomSpot();
      post(spot.x, spot.y, true);
    } else {
      setComposerOpen(false);
      setPlacing(true);
    }
  }, [post]);

  const cancelPlacing = useCallback(() => {
    setPlacing(false);
    setComposerOpen(true);
  }, []);

  const report = useCallback(
    async (id: string, reason: ReportReason) => {
      const ok = await reportCard(id, reason);
      if (ok) {
        removeEverywhere(id); //hide it for this reader straight away
        setToast(
          reason === "worried"
            ? "Thank you. A person on the team will look at it soon."
            : "Thanks. It's hidden for you and a person will review it.",
        );
      } else {
        setToast("Couldn't send the report. Try again in a moment.");
      }
    },
    [removeEverywhere],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  //------------------------------------------------------------ keyboard
  //N: write a card. canvas only: arrows pan, + and - zoom, 0 goes home.
  const { pan, zoomBy, goHome } = canvas;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (composerOpen || support || bottleOpen || sleepChooser || sleepMinutes !== null) return;
      if ((e.key === "n" || e.key === "N") && !placing) {
        openComposer();
        e.preventDefault();
        return;
      }
      if (viewRef.current !== "canvas") return;
      switch (e.key) {
        case "ArrowLeft": pan(-1, 0); break;
        case "ArrowRight": pan(1, 0); break;
        case "ArrowUp": pan(0, -1); break;
        case "ArrowDown": pan(0, 1); break;
        case "+": case "=": zoomBy(1.25); break;
        case "-": case "_": zoomBy(0.8); break;
        case "0": goHome(); break;
        case "Escape": if (placing) cancelPlacing(); break;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [composerOpen, support, bottleOpen, sleepChooser, sleepMinutes, placing, openComposer, cancelPlacing, pan, zoomBy, goHome]);

  //------------------------------------------------------------ render
  return (
    <CardMenuProvider>
    <main className={`app app--${view}`}>
      <TopBar
        view={view}
        live={live.status}
        onView={switchView}
        onSupport={() => setSupport({ message: null, resources: null })}
      />

      {view === "feed" ? (
        <FeedView
          items={feed.items}
          justNow={feed.justNow}
          fresh={fresh}
          loading={feed.loading}
          hasMore={feed.hasMore}
          onLoadMore={feed.loadMore}
          onReport={report}
          header={<PromptBanner inline onAnswer={(text) => openComposer(text)} />}
        />
      ) : (
        <>
          <PromptBanner onAnswer={(text) => openComposer(text)} />
          <CanvasView
            camera={canvas.camera}
            onCamera={canvas.setCamera}
            onSize={canvas.setSize}
            cards={canvas.shown}
            fresh={fresh}
            placing={placing}
            posting={posting}
            draftText={draft.text}
            onPlace={post}
            onReport={report}
          />
          {canvas.loaded && canvas.shown.length === 0 && !placing && (
            <p className="empty" role="status">
              Nothing here yet. You could be the first light in this corner.
            </p>
          )}
        </>
      )}

      <BottomBar
        canvas={view === "canvas"}
        placing={placing}
        posting={posting}
        onWrite={() => openComposer()}
        onBottle={() => setBottleOpen(true)}
        onSleep={() => setSleepChooser(true)}
        onZoom={zoomBy}
        onHome={goHome}
        onPlaceInMiddle={() => post(canvas.camera.x, canvas.camera.y, true)}
        onCancelPlacing={cancelPlacing}
      />

      {composerOpen && (
        <Composer
          draft={draft}
          onChange={setDraft}
          placeholder={placeholder}
          error={composerError}
          submitLabel={view === "feed" ? "Post it" : "Place it on the canvas →"}
          busy={posting}
          onNext={submit}
          onClose={() => setComposerOpen(false)}
        />
      )}

      {support && (
        <SupportPanel message={support.message} resources={support.resources} onClose={() => setSupport(null)} />
      )}

      {bottleOpen && (
        <BottlePanel
          onReport={report}
          onClose={() => setBottleOpen(false)}
          onReply={() => {
            setBottleOpen(false);
            openComposer("Leave a card for the next person who opens a bottle…");
          }}
        />
      )}

      {sleepChooser && (
        <SleepChooser
          onClose={() => setSleepChooser(false)}
          onStart={(m) => {
            setSleepChooser(false);
            setSleepMinutes(m);
          }}
        />
      )}

      {sleepMinutes !== null && view === "feed" && (
        <SleepMode minutes={sleepMinutes} onWake={() => setSleepMinutes(null)} />
      )}
      {about && <AboutSheet onClose={closeAbout} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
    </CardMenuProvider>
  );
}