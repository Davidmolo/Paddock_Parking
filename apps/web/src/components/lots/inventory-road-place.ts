import type { AddedYard } from "./types";
import type { DrawStamp, YardMark } from "./yard-design-types";
import { markHits, markParts, snapSpaceTopLeft } from "./draw-snap";
import { roadLaneSpan, roadOnLand, spaceRectsForPlacement, yardFeetBox } from "./blank-yard";

export type PlacedRect = {
  x: number;
  y: number;
  length: number;
  width: number;
  kind: YardMark["category"] | "lot";
  /** Road arm direction. Short leftovers stay on the stamp axis. */
  axis?: "h" | "v";
};

type RoadPlacement = {
  x: number;
  y: number;
  length: number;
  width: number;
  valid: boolean;
};

const MIN_ROAD_RUN = 2;
const ROAD_JOIN_ALONG = 96;
const ROAD_JOIN_ACROSS = 48;
const ROAD_EDGE_PULL = 24;
const ROAD_END_PULL = 12;
const ROAD_CROSS = 2;

function roadAxis(shape: string, length: number, width: number): "h" | "v" {
  if (shape === "road_h") return "h";
  if (shape === "road_v") return "v";
  return length + 0.5 >= width ? "h" : "v";
}

export function placedRects(yard: AddedYard): PlacedRect[] {
  return [
    ...spaceRectsForPlacement(yard).map((rect) => ({ ...rect, kind: "lot" as const })),
    ...(yard.marks ?? []).filter((mark) => mark.category !== "labels").flatMap((mark) =>
      markParts(mark).map((part) => ({
        x: mark.x + part.dx,
        y: mark.y + part.dy,
        length: part.length,
        width: part.width,
        kind: mark.category,
        axis: mark.category === "roads" ? roadAxis(mark.shape, part.length, part.width) : undefined,
      })),
    ),
  ];
}

/** Gates may sit on a road. Lots, roads, and gates otherwise stop at a shared edge. */
export function stampBlockedBy(stamp: DrawStamp, peer: PlacedRect) {
  if (stamp.category === "gates" && peer.kind === "roads") return false;
  if (stamp.category === "roads" && peer.kind === "gates") return false;
  if (stamp.category === "labels") return false;
  return true;
}

function roadBlocks(yard: AddedYard) {
  return (yard.marks ?? [])
    .filter((mark) => mark.category === "roads")
    .flatMap((mark) =>
      markParts(mark).map((part) => ({
        x: mark.x + part.dx,
        y: mark.y + part.dy,
        length: part.length,
        width: part.width,
        horizontal: roadAxis(mark.shape, part.length, part.width) === "h",
      })),
    );
}

function roadMates(yard: AddedYard, horizontal: boolean, clickX: number, clickY: number) {
  const across = horizontal ? clickY : clickX;
  const along = horizontal ? clickX : clickY;
  return roadBlocks(yard).filter((part) => {
    if (part.horizontal !== horizontal) return false;
    const p0 = horizontal ? part.y : part.x;
    const thick = horizontal ? part.width : part.length;
    const a0 = horizontal ? part.x : part.y;
    const a1 = horizontal ? part.x + part.length : part.y + part.width;
    if (along < a0 - ROAD_JOIN_ALONG || along > a1 + ROAD_JOIN_ALONG) return false;
    return across >= p0 - ROAD_JOIN_ACROSS && across <= p0 + thick + ROAD_JOIN_ACROSS;
  });
}

function mateAcrossDist(
  mate: { x: number; y: number; length: number; width: number },
  horizontal: boolean,
  clickX: number,
  clickY: number,
) {
  const mid = horizontal ? mate.y + mate.width / 2 : mate.x + mate.length / 2;
  return Math.abs((horizontal ? clickY : clickX) - mid);
}

function nearestRoadMate(yard: AddedYard, horizontal: boolean, clickX: number, clickY: number) {
  const along = horizontal ? clickX : clickY;
  return roadMates(yard, horizontal, clickX, clickY).sort((a, b) => {
    const across = mateAcrossDist(a, horizontal, clickX, clickY) - mateAcrossDist(b, horizontal, clickX, clickY);
    if (Math.abs(across) > 0.5) return across;
    const alongDist = (part: typeof a) => {
      const a0 = horizontal ? part.x : part.y;
      const a1 = horizontal ? part.x + part.length : part.y + part.width;
      if (along < a0) return a0 - along;
      if (along > a1) return along - a1;
      return 0;
    };
    return alongDist(a) - alongDist(b);
  })[0];
}

function freeRoadGap(lo: number, hi: number, blocks: { a0: number; a1: number }[], along: number) {
  const cuts = blocks
    .map((block) => ({ a0: Math.max(lo, block.a0), a1: Math.min(hi, block.a1) }))
    .filter((block) => block.a1 > block.a0 + 0.05)
    .sort((a, b) => a.a0 - b.a0);
  const gaps: { lo: number; hi: number }[] = [];
  let cursor = lo;
  for (const cut of cuts) {
    if (cut.a0 > cursor + 0.05) gaps.push({ lo: cursor, hi: cut.a0 });
    cursor = Math.max(cursor, cut.a1);
  }
  if (hi > cursor + 0.05) gaps.push({ lo: cursor, hi });
  if (!gaps.length) return null;
  const hit = gaps.find((gap) => along >= gap.lo - 0.4 && along <= gap.hi + 0.4);
  if (hit) return hit;
  return gaps.reduce((best, gap) => {
    const dist = along < gap.lo ? gap.lo - along : along - gap.hi;
    const bestDist = along < best.lo ? best.lo - along : along - best.hi;
    return dist < bestDist ? gap : best;
  });
}

function roadBlocked(
  yard: AddedYard,
  stamp: DrawStamp,
  rect: { x: number; y: number; length: number; width: number },
) {
  const peers = placedRects(yard);
  return markParts({ ...stamp, length: rect.length, width: rect.width }).some((part) => {
    const axis = roadAxis(stamp.shape, part.length, part.width);
    return peers.some((item) => {
      if (item.kind === "roads" && item.axis && item.axis !== axis) return false;
      return (
        stampBlockedBy(stamp, item) &&
        markHits({ x: rect.x + part.dx, y: rect.y + part.dy, length: part.length, width: part.width }, item)
      );
    });
  });
}

/** Same-direction roads cut the lane. A crossing road is a stop, with a short overlap so the join looks flush. Lots stop the lane at their edge. */
function laneCuts(yard: AddedYard, horizontal: boolean, lane: number, thick: number) {
  const cuts: { a0: number; a1: number }[] = [];
  for (const part of roadBlocks(yard)) {
    const p0 = horizontal ? part.y : part.x;
    const p1 = horizontal ? part.y + part.width : part.x + part.length;
    if (lane >= p1 - 0.2 || lane + thick <= p0 + 0.2) continue;
    const a0 = horizontal ? part.x : part.y;
    const a1 = horizontal ? part.x + part.length : part.y + part.width;
    if (part.horizontal === horizontal || a1 - a0 <= ROAD_CROSS * 2 + 0.5) cuts.push({ a0, a1 });
    else cuts.push({ a0: a0 + ROAD_CROSS, a1: a1 - ROAD_CROSS });
  }
  for (const lot of spaceRectsForPlacement(yard)) {
    const p0 = horizontal ? lot.y : lot.x;
    const p1 = p0 + (horizontal ? lot.width : lot.length);
    if (lane >= p1 - 0.2 || lane + thick <= p0 + 0.2) continue;
    cuts.push(horizontal ? { a0: lot.x, a1: lot.x + lot.length } : { a0: lot.y, a1: lot.y + lot.width });
  }
  return cuts;
}

/** Straight road stays on the existing lane and fills the leftover run to the yard edge. */
function straightRoadPlacement(
  yard: AddedYard,
  stamp: DrawStamp,
  length: number,
  width: number,
  clickX: number,
  clickY: number,
): RoadPlacement {
  const box = yardFeetBox(yard);
  const peers = placedRects(yard);
  const obstacles = peers
    .filter((peer) => peer.kind !== "roads")
    .map(({ x, y, length: peerLength, width: peerWidth }) => ({
      x,
      y,
      length: peerLength,
      width: peerWidth,
    }));
  const at = snapSpaceTopLeft(clickX, clickY, length, width, box, obstacles, markParts({ ...stamp, length, width }));
  const horizontal = stamp.shape === "road_h";
  const along = horizontal ? clickX : clickY;
  const mate =
    nearestRoadMate(yard, horizontal, clickX, clickY) ??
    nearestRoadMate(yard, horizontal, at.x + length / 2, at.y + width / 2);
  let lane = mate ? (horizontal ? mate.y : mate.x) : horizontal ? at.y : at.x;
  const thick = mate ? (horizontal ? mate.width : mate.length) : horizontal ? width : length;
  const across = roadLaneSpan(yard, !horizontal, along - 1, along + 1);
  if (!mate) {
    if (lane <= across.min + ROAD_EDGE_PULL) lane = across.min;
    else if (lane + thick >= across.max - ROAD_EDGE_PULL) lane = across.max - thick;
  }
  const run = horizontal ? length : width;
  const span = roadLaneSpan(yard, horizontal, lane, lane + thick);
  const gap = freeRoadGap(span.min, span.max, laneCuts(yard, horizontal, lane, thick), along);
  if (!gap || gap.hi - gap.lo < MIN_ROAD_RUN) return { x: at.x, y: at.y, length, width, valid: false };
  const room = gap.hi - gap.lo;
  const between = gap.lo > span.min + 0.8 && gap.hi < span.max - 0.8;
  const fitted = between || room <= run + ROAD_END_PULL ? room : run;
  let start = fitted === room ? gap.lo : Math.min(gap.hi - fitted, Math.max(gap.lo, horizontal ? at.x : at.y));
  if (fitted === run) {
    const pullLo = gap.lo === span.min ? ROAD_EDGE_PULL : ROAD_END_PULL;
    const pullHi = gap.hi === span.max ? ROAD_EDGE_PULL : ROAD_END_PULL;
    if (start - gap.lo <= pullLo) start = gap.lo;
    else if (gap.hi - (start + fitted) <= pullHi) start = gap.hi - fitted;
  }
  const rect = horizontal
    ? { x: start, y: lane, length: fitted, width: thick }
    : { x: lane, y: start, length: thick, width: fitted };
  return { ...rect, valid: roadOnLand(yard, rect.length, rect.width, rect.x, rect.y) && !roadBlocked(yard, stamp, rect) };
}

/** Corner and T roads lock each arm to the nearby lane, then sit on the yard edge. */
function joinedRoadPlacement(
  yard: AddedYard,
  stamp: DrawStamp,
  length: number,
  width: number,
  clickX: number,
  clickY: number,
): RoadPlacement {
  const parts = markParts({ ...stamp, length, width });
  let x = clickX - length / 2;
  let y = clickY - width / 2;
  const arms = parts.map((part) => {
    const horizontal = part.length + 0.5 >= part.width;
    return { part, horizontal, mate: nearestRoadMate(yard, horizontal, clickX, clickY) };
  });
  const hMate = arms.find((arm) => arm.horizontal)?.mate;
  const vMate = arms.find((arm) => !arm.horizontal)?.mate;
  const hDist = hMate ? mateAcrossDist(hMate, true, clickX, clickY) : Infinity;
  const vDist = vMate ? mateAcrossDist(vMate, false, clickX, clickY) : Infinity;
  const lockY = Boolean(hMate) && hDist <= vDist + 2;
  const lockX = Boolean(vMate) && vDist + 2 < hDist;
  for (const arm of arms) {
    if (!arm.mate) continue;
    if (arm.horizontal && lockY) y = arm.mate.y - arm.part.dy;
    if (!arm.horizontal && lockX) x = arm.mate.x - arm.part.dx;
  }
  if (!lockX) {
    for (const part of parts) {
      const a0 = x + part.dx;
      const a1 = a0 + part.length;
      const span = roadLaneSpan(yard, true, y + part.dy, y + part.dy + part.width);
      if (a0 <= span.min + ROAD_EDGE_PULL) x += span.min - a0;
      else if (a1 >= span.max - ROAD_EDGE_PULL) x += span.max - a1;
    }
  }
  if (!lockY) {
    for (const part of parts) {
      const a0 = y + part.dy;
      const a1 = a0 + part.width;
      const span = roadLaneSpan(yard, false, x + part.dx, x + part.dx + part.length);
      if (a0 <= span.min + ROAD_EDGE_PULL) y += span.min - a0;
      else if (a1 >= span.max - ROAD_EDGE_PULL) y += span.max - a1;
    }
  }
  for (const arm of arms) {
    if (!arm.mate) continue;
    if (arm.horizontal && lockY && !lockX) {
      const a0 = x + arm.part.dx;
      const m1 = arm.mate.x + arm.mate.length;
      if (Math.abs(a0 - m1) <= ROAD_JOIN_ALONG) x += m1 - a0;
      else if (Math.abs(a0 + arm.part.length - arm.mate.x) <= ROAD_JOIN_ALONG) x += arm.mate.x - (a0 + arm.part.length);
    }
    if (!arm.horizontal && lockX && !lockY) {
      const a0 = y + arm.part.dy;
      const m1 = arm.mate.y + arm.mate.width;
      if (Math.abs(a0 - m1) <= ROAD_JOIN_ALONG) y += m1 - a0;
      else if (Math.abs(a0 + arm.part.width - arm.mate.y) <= ROAD_JOIN_ALONG) y += arm.mate.y - (a0 + arm.part.width);
    }
  }
  const rect = { x, y, length, width };
  return { ...rect, valid: roadOnLand(yard, length, width, x, y) && !roadBlocked(yard, stamp, rect) };
}

export function roadStampPlacement(
  yard: AddedYard,
  stamp: DrawStamp,
  length: number,
  width: number,
  clickX: number,
  clickY: number,
): RoadPlacement {
  if (stamp.shape === "road_h" || stamp.shape === "road_v") {
    return straightRoadPlacement(yard, stamp, length, width, clickX, clickY);
  }
  return joinedRoadPlacement(yard, stamp, length, width, clickX, clickY);
}
