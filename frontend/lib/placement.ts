//find a free spot on the canvas for a new card, so it does not land on top of
//another one. used when the canvas picks the place (posting from the feed,
//"Put it in the middle"); a spot the reader taps is kept as it is.
//
//candidates spiral outward from a starting point; each is checked with the
//normal viewport query for cards close enough to overlap. a few candidates
//are checked at once to keep posting quick.

import { fetchViewport } from "./api";

const CARD_W = 240; //canvas card width (globals.css .card)
const GAP = 16;
const TEXT_REACH = 160; //vertical distance between centres that keeps two text cards apart
const IMAGE_REACH = 250; //same, when the new card has a photo (it is taller)
const STEP = 150; //spiral spacing between candidates
const BATCH = 8;
const BATCHES = 8;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

type Spot = { x: number; y: number };

function candidate(cx: number, cy: number, i: number): Spot {
  if (i === 0) return { x: cx, y: cy };
  const r = STEP * Math.sqrt(i);
  const a = i * GOLDEN;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

async function crowd(s: Spot, reachY: number): Promise<number> {
  const halfX = CARD_W + GAP;
  try {
    const cards = await fetchViewport({ min_x: s.x - halfX, max_x: s.x + halfX, min_y: s.y - reachY, max_y: s.y + reachY });
    return cards.length;
  } catch {
    return Number.POSITIVE_INFINITY; //could not check: treat as busy
  }
}

/** nearest free spot to (cx, cy); the least crowded candidate if none is free. */
export async function findFreeSpot(cx: number, cy: number, withImage: boolean): Promise<Spot> {
  const reachY = withImage ? IMAGE_REACH : TEXT_REACH;
  let best = { spot: { x: cx, y: cy }, n: Number.POSITIVE_INFINITY };
  for (let b = 0; b < BATCHES; b++) {
    const spots = Array.from({ length: BATCH }, (_, k) => candidate(cx, cy, b * BATCH + k));
    const counts = await Promise.all(spots.map((s) => crowd(s, reachY)));
    for (let k = 0; k < spots.length; k++) {
      if (counts[k] === 0) return spots[k];
      if (counts[k] < best.n) best = { spot: spots[k], n: counts[k] };
    }
  }
  return best.spot;
}
