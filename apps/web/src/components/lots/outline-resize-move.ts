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

function nearSideEdge(
  point: number[],
  side: BoxSide,
  box: { minX: number; maxX: number; minY: number; maxY: number },
) {
  const span = side === "e" || side === "w" ? box.maxX - box.minX : box.maxY - box.minY;
  const margin = Math.max(120, span * 0.22);
  if (side === "e") return point[0]! >= box.maxX - margin;
  if (side === "w") return point[0]! <= box.minX + margin;
  if (side === "s") return point[1]! >= box.maxY - margin;
  return point[1]! <= box.minY + margin;
}

/** A one-edge side would spike; pull in neighbors that still sit on that edge. */
function expandShortChain(
  base: number[][],
  box: { minX: number; maxX: number; minY: number; maxY: number },
  side: BoxSide,
  ids: Set<number>,
) {
  if (ids.size === 0 || ids.size > 3) return;
  const n = base.length;
  let grew = true;
  while (grew) {
    grew = false;
    for (const i of [...ids]) {
      for (const next of [(i + 1) % n, (i - 1 + n) % n]) {
        if (ids.has(next) || !nearSideEdge(base[next]!, side, box)) continue;
        ids.add(next);
        grew = true;
      }
    }
  }
}

/** Move only the dragged side or corner. The opposite edges stay put. */
function moveDraggedSides(drag: OutlineDrag, dFx: number, dFy: number) {
  const sides = dragSides(drag);
  const moveX = new Set<number>();
  const moveY = new Set<number>();
  const base = drag.base;
  for (let i = 0; i < base.length; i++) {
    const j = (i + 1) % base.length;
    const side = nearestSide(
      (base[i]![0]! + base[j]![0]!) / 2,
      (base[i]![1]! + base[j]![1]!) / 2,
      drag.minX,
      drag.maxX,
      drag.minY,
      drag.maxY,
    );
    if (!sides.includes(side)) continue;
    if (side === "e" || side === "w") {
      moveX.add(i);
      moveX.add(j);
    } else {
      moveY.add(i);
      moveY.add(j);
    }
  }
  for (const side of sides) expandShortChain(base, drag, side, side === "e" || side === "w" ? moveX : moveY);
  return base.map((point, i) => [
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
  if (!nextBox(drag, dFx, dFy)) return drag.base;
  const moved = moveDraggedSides(drag, dFx, dFy);
  if (outlineCrosses(moved) && !outlineCrosses(drag.base)) return drag.base;
  return moved;
}
