import type { BoxSide, OutlineDrag } from "./outline-resize-handles";

const MIN_FT = 8;

export function nearestSide(
  midX: number,
  midY: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): BoxSide {
  const opts: { side: BoxSide; d: number }[] = [
    { side: "e", d: maxX - midX },
    { side: "w", d: midX - minX },
    { side: "s", d: maxY - midY },
    { side: "n", d: midY - minY },
  ];
  opts.sort((a, b) => a.d - b.d);
  return opts[0]!.side;
}

function dragSides(drag: OutlineDrag): BoxSide[] {
  if (drag.kind === "side") return [drag.side];
  if (drag.corner === "nw") return ["n", "w"];
  if (drag.corner === "ne") return ["n", "e"];
  if (drag.corner === "se") return ["s", "e"];
  return ["s", "w"];
}

/** If the new box would be too small, keep the previous edge (no snap-expand). */
function nextBox(drag: OutlineDrag, dFx: number, dFy: number) {
  const { minX: oMinX, maxX: oMaxX, minY: oMinY, maxY: oMaxY } = drag;
  let nMinX = oMinX;
  let nMaxX = oMaxX;
  let nMinY = oMinY;
  let nMaxY = oMaxY;
  if (drag.kind === "corner") {
    if (drag.corner === "se") {
      nMaxX = oMaxX + dFx;
      nMaxY = oMaxY + dFy;
    } else if (drag.corner === "nw") {
      nMinX = oMinX + dFx;
      nMinY = oMinY + dFy;
    } else if (drag.corner === "ne") {
      nMaxX = oMaxX + dFx;
      nMinY = oMinY + dFy;
    } else {
      nMinX = oMinX + dFx;
      nMaxY = oMaxY + dFy;
    }
  } else if (drag.side === "e") nMaxX = oMaxX + dFx;
  else if (drag.side === "w") nMinX = oMinX + dFx;
  else if (drag.side === "s") nMaxY = oMaxY + dFy;
  else nMinY = oMinY + dFy;
  if (nMaxX - nMinX < MIN_FT || nMaxY - nMinY < MIN_FT) return null;
  return { nMinX, nMaxX, nMinY, nMaxY };
}

type SideBox = { minX: number; maxX: number; minY: number; maxY: number };

const SIDE_EPS = 1;

function distToSide(point: number[], side: BoxSide, box: SideBox) {
  if (side === "e") return box.maxX - point[0]!;
  if (side === "w") return point[0]! - box.minX;
  if (side === "s") return box.maxY - point[1]!;
  return point[1]! - box.minY;
}

function sitsOnSide(point: number[], side: BoxSide, box: SideBox) {
  return distToSide(point, side, box) <= SIDE_EPS;
}

function cornerIndex(base: number[][], x: number, y: number) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < base.length; i++) {
    const d = Math.hypot(base[i]![0]! - x, base[i]![1]! - y);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}

function walkChain(n: number, from: number, to: number, dir: 1 | -1) {
  const ids = [from];
  let i = from;
  while (i !== to && ids.length <= n) {
    i = (i + dir + n) % n;
    ids.push(i);
  }
  return ids;
}

function chainScore(base: number[][], ids: number[], side: BoxSide, box: SideBox) {
  return ids.reduce((sum, i) => sum + distToSide(base[i]!, side, box), 0) / ids.length;
}

function sideEnds(side: BoxSide, box: SideBox): [number, number, number, number] {
  if (side === "n") return [box.minX, box.minY, box.maxX, box.minY];
  if (side === "s") return [box.minX, box.maxY, box.maxX, box.maxY];
  if (side === "w") return [box.minX, box.minY, box.minX, box.maxY];
  return [box.maxX, box.minY, box.maxX, box.maxY];
}

/** Whole boundary chain for one side, including a jog that still sits on that edge. */
function sideChain(base: number[][], side: BoxSide, box: SideBox) {
  const [ax, ay, bx, by] = sideEnds(side, box);
  const from = cornerIndex(base, ax, ay);
  const to = cornerIndex(base, bx, by);
  const fwd = walkChain(base.length, from, to, 1);
  const back = walkChain(base.length, from, to, -1);
  const ids = new Set(chainScore(base, fwd, side, box) <= chainScore(base, back, side, box) ? fwd : back);
  const n = base.length;
  let grew = true;
  while (grew) {
    grew = false;
    for (const i of [...ids]) {
      for (const next of [(i + 1) % n, (i - 1 + n) % n]) {
        if (ids.has(next) || !sitsOnSide(base[next]!, side, box)) continue;
        ids.add(next);
        grew = true;
      }
    }
  }
  return ids;
}

const FOLD_EPS = 0.5;

function foldsBack(a: number[], b: number[], c: number[]) {
  const sameX = Math.abs(a[0]! - b[0]!) <= FOLD_EPS && Math.abs(b[0]! - c[0]!) <= FOLD_EPS;
  const sameY = Math.abs(a[1]! - b[1]!) <= FOLD_EPS && Math.abs(b[1]! - c[1]!) <= FOLD_EPS;
  if (sameX) return (b[1]! - a[1]!) * (c[1]! - b[1]!) < 0 && Math.abs(b[1]! - a[1]!) > Math.abs(c[1]! - a[1]!);
  if (sameY) return (b[0]! - a[0]!) * (c[0]! - b[0]!) < 0 && Math.abs(b[0]! - a[0]!) > Math.abs(c[0]! - a[0]!);
  return false;
}

/** Drop a point that runs past the side and comes back, so the wall stays one edge. */
function dropFoldBacks(outline: number[][]) {
  const out = outline.map((point) => [point[0]!, point[1]!]);
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length]!;
      const c = out[(i + 1) % out.length]!;
      if (!foldsBack(a, out[i]!, c)) continue;
      out.splice(i, 1);
      changed = true;
      break;
    }
  }
  return out;
}

/** Move only the dragged side or corner. The opposite edges stay put. */
function moveDraggedSides(drag: OutlineDrag, dFx: number, dFy: number) {
  const moveX = new Set<number>();
  const moveY = new Set<number>();
  for (const side of dragSides(drag)) {
    const ids = sideChain(drag.base, side, drag);
    const bucket = side === "e" || side === "w" ? moveX : moveY;
    for (const i of ids) bucket.add(i);
  }
  return drag.base.map((point, i) => [
    point[0]! + (moveX.has(i) ? dFx : 0),
    point[1]! + (moveY.has(i) ? dFy : 0),
  ]);
}

function outlineCrosses(outline: number[][]) {
  const n = outline.length;
  const turn = (p: number[], q: number[], r: number[]) =>
    (q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!);
  for (let i = 0; i < n; i++) {
    const a = outline[i]!;
    const b = outline[(i + 1) % n]!;
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const c = outline[j]!;
      const d = outline[(j + 1) % n]!;
      if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true;
    }
  }
  return false;
}

export function outlineDuringDrag(drag: OutlineDrag, feetX: number, feetY: number): number[][] {
  const dFx = feetX - drag.grabFeetX;
  const dFy = feetY - drag.grabFeetY;
  if (!nextBox(drag, dFx, dFy)) return dropFoldBacks(drag.base);
  const moved = dropFoldBacks(moveDraggedSides(drag, dFx, dFy));
  if (outlineCrosses(moved) && !outlineCrosses(drag.base)) return drag.base;
  return moved;
}
