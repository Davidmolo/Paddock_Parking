/**
 * Picture-yard resize: feet-space bounding box (parcel axes), grab-relative delta,
 * preview while dragging, commit on release. Scale frozen for pointer→feet for the gesture.
 */
import type { AddedYard } from "./types";
import { outlineMaxReach } from "@/lib/yard-acre-margin";
import { nearestSide, outlineDuringDrag } from "./outline-resize-move";

export { outlineDuringDrag };

const UPFT = 1.5;
const YAW = (32 * Math.PI) / 180;
const COS = Math.cos(YAW);
const SIN = Math.sin(YAW);
const KY = 0.62;
const CX = 675;
const CY = 500;
const OX = 1160;
const OY = 584;
export const LOT_Z = 20;
const BOUNDARY_HIT = 16;
type Pt = [number, number];

function iso(px: number, py: number, h = 0): Pt {
  const dx = px - CX;
  const dy = py - CY;
  return [OX + (dx * COS - dy * SIN), OY + (dx * SIN + dy * COS) * KY - h];
}

export function pictureOutlineScale(yard: AddedYard) {
  const max = outlineMaxReach(yard.outline);
  const reach = yard.span > 0 ? yard.span : max;
  const scale = (reach * UPFT) / (max || 1);
  return { scale, max, reach };
}

export function planFeetToIso(feetX: number, feetY: number, scale: number) {
  return iso(CX + feetX * scale, CY + feetY * scale, LOT_Z);
}

/** Plan (pre-iso) point → outline feet using frozen gesture scale. */
export function planToOutlineFeet(planX: number, planY: number, frozenScale: number): Pt {
  return [(planX - CX) / frozenScale, (planY - CY) / frozenScale];
}

export type BoxCorner = "nw" | "ne" | "se" | "sw";
export type BoxSide = "n" | "s" | "e" | "w";

type FeetFrame = {
  base: number[][];
  frozenScale: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  grabFeetX: number;
  grabFeetY: number;
};

export type OutlineDrag =
  | ({ kind: "corner"; corner: BoxCorner } & FeetFrame)
  | ({ kind: "side"; side: BoxSide } & FeetFrame);

export function outlineBbox(outline: number[][]) {
  const xs = outline.map((p) => p[0]!);
  const ys = outline.map((p) => p[1]!);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

function copyOutline(outline: number[][]) {
  return outline.map((p) => [p[0]!, p[1]!]);
}

export function feetFrameAtStart(outline: number[][], frozenScale: number): FeetFrame {
  const box = outlineBbox(outline);
  return {
    base: copyOutline(outline),
    frozenScale,
    ...box,
    grabFeetX: 0,
    grabFeetY: 0,
  };
}

/** Screen angle of map +X (east) and +Y (south) after the isometric tilt. */
const EAST_DEG = (Math.atan2(SIN * KY, COS) * 180) / Math.PI;
const SOUTH_DEG = (Math.atan2(COS * KY, -SIN) * 180) / Math.PI;
const SE_DEG = (Math.atan2((SIN + COS) * KY, COS - SIN) * 180) / Math.PI;
const NE_DEG = (Math.atan2((SIN - COS) * KY, COS + SIN) * 180) / Math.PI;

function isoArrowCursor(angleDeg: number, fallback: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g transform="rotate(${angleDeg.toFixed(2)} 16 16)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 16h22M5 16l5-5M5 16l5 5M27 16l-5-5M27 16l-5 5" stroke="#fff" stroke-width="4"/><path d="M5 16h22M5 16l5-5M5 16l5 5M27 16l-5-5M27 16l-5 5" stroke="#111" stroke-width="2"/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 16 16, ${fallback}`;
}

function cornerCursor(corner: BoxCorner) {
  if (corner === "nw" || corner === "se") return isoArrowCursor(SE_DEG, "nwse-resize");
  return isoArrowCursor(NE_DEG, "nesw-resize");
}

function sideCursor(side: BoxSide) {
  if (side === "e" || side === "w") return isoArrowCursor(EAST_DEG, "ew-resize");
  return isoArrowCursor(SOUTH_DEG, "ns-resize");
}

export function startOutlineDrag(
  target: Element,
  outline: number[][],
  frozenScale: number,
): { drag: OutlineDrag; cursor: string } | null {
  const frame = feetFrameAtStart(outline, frozenScale);
  const box = outlineBbox(outline);

  const seg = target.closest("[data-outline-seg]")?.getAttribute("data-outline-seg");
  if (seg != null) {
    const index = Number(seg);
    if (Number.isFinite(index) && outline.length > 2) {
      const j = (index + 1) % outline.length;
      const midX = (outline[index]![0]! + outline[j]![0]!) / 2;
      const midY = (outline[index]![1]! + outline[j]![1]!) / 2;
      const side = nearestSide(midX, midY, box.minX, box.maxX, box.minY, box.maxY);
      return { drag: { kind: "side", side, ...frame }, cursor: sideCursor(side) };
    }
  }
  const side = target.closest("[data-outline-side]")?.getAttribute("data-outline-side") as BoxSide | null;
  if (side === "n" || side === "s" || side === "e" || side === "w") {
    return { drag: { kind: "side", side, ...frame }, cursor: sideCursor(side) };
  }
  const corner = target.closest("[data-outline-corner]")?.getAttribute("data-outline-corner") as BoxCorner | null;
  if (corner === "nw" || corner === "ne" || corner === "se" || corner === "sw") {
    return { drag: { kind: "corner", corner, ...frame }, cursor: cornerCursor(corner) };
  }
  return null;
}

const SNAP_FT = 0.25;

export function snapOutlineFeet(outline: number[][]) {
  return outline.map(([x, y]) => [Math.round(x / SNAP_FT) * SNAP_FT, Math.round(y / SNAP_FT) * SNAP_FT]);
}

export function withGrabFeet(drag: OutlineDrag, feetX: number, feetY: number): OutlineDrag {
  return { ...drag, grabFeetX: feetX, grabFeetY: feetY };
}

export function outlineDuringDragSnap(drag: OutlineDrag, feetX: number, feetY: number): number[][] {
  return snapOutlineFeet(outlineDuringDrag(drag, feetX, feetY));
}

function nearestVertex(outline: number[][], fx: number, fy: number) {
  let best = outline[0]!;
  let bestD = Infinity;
  for (const p of outline) {
    const d = Math.hypot(p[0]! - fx, p[1]! - fy);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function nearestEdgeMid(outline: number[][], side: BoxSide, box: ReturnType<typeof outlineBbox>) {
  let best = outline[0]!;
  let bestD = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    const mx = (outline[i]![0]! + outline[j]![0]!) / 2;
    const my = (outline[i]![1]! + outline[j]![1]!) / 2;
    const d =
      side === "e"
        ? box.maxX - mx
        : side === "w"
          ? mx - box.minX
          : side === "s"
            ? box.maxY - my
            : my - box.minY;
    if (d < bestD) {
      best = [mx, my];
      bestD = d;
    }
  }
  return best;
}

function handleGeometry(outline: number[][], scale: number) {
  const box = outlineBbox(outline);
  const cornerFeet: { corner: BoxCorner; fx: number; fy: number }[] = [
    { corner: "nw", fx: box.minX, fy: box.minY },
    { corner: "ne", fx: box.maxX, fy: box.minY },
    { corner: "se", fx: box.maxX, fy: box.maxY },
    { corner: "sw", fx: box.minX, fy: box.maxY },
  ];
  const corners = cornerFeet.map(({ corner, fx, fy }) => {
    const v = nearestVertex(outline, fx, fy);
    const [sx, sy] = planFeetToIso(v[0]!, v[1]!, scale);
    return { corner, sx, sy };
  });

  const sides = (["n", "s", "e", "w"] as const).map((side) => {
    const mid = nearestEdgeMid(outline, side, box);
    const [sx, sy] = planFeetToIso(mid[0]!, mid[1]!, scale);
    return { side, sx, sy };
  });

  const segments = outline.map((p, i) => {
    const j = (i + 1) % outline.length;
    const a = planFeetToIso(p[0]!, p[1]!, scale);
    const b = planFeetToIso(outline[j]![0]!, outline[j]![1]!, scale);
    const midXSeg = (p[0]! + outline[j]![0]!) / 2;
    const midYSeg = (p[1]! + outline[j]![1]!) / 2;
    const side = nearestSide(midXSeg, midYSeg, box.minX, box.maxX, box.minY, box.maxY);
    return { i, a, b, cursor: sideCursor(side) };
  });

  return { segments, corners, sides };
}

type HandleProps = {
  yard: AddedYard;
  active: boolean;
  scale?: number;
};

export function OutlineResizeHandles({ yard, active, scale: scaleOverride }: HandleProps) {
  if (!active || yard.kind !== "picture" || yard.outline.length < 3) return null;

  const scale = scaleOverride ?? pictureOutlineScale(yard).scale;
  const { segments, corners, sides } = handleGeometry(yard.outline, scale);

  return (
    <g className="outline-resize-handles" aria-hidden>
      {segments.map((seg) => (
        <path
          key={`seg-${seg.i}`}
          data-outline-seg={seg.i}
          d={`M ${seg.a[0].toFixed(1)} ${seg.a[1].toFixed(1)} L ${seg.b[0].toFixed(1)} ${seg.b[1].toFixed(1)}`}
          fill="none"
          stroke="transparent"
          strokeWidth={BOUNDARY_HIT}
          pointerEvents="stroke"
          style={{ cursor: seg.cursor }}
        />
      ))}
      {sides.map(({ side, sx, sy }) => (
        <circle
          key={`side-${side}`}
          data-outline-side={side}
          cx={sx}
          cy={sy}
          r={BOUNDARY_HIT / 2}
          fill="transparent"
          stroke="none"
          style={{ cursor: sideCursor(side) }}
        />
      ))}
      {corners.map(({ corner, sx, sy }) => (
        <circle
          key={`corner-${corner}`}
          data-outline-corner={corner}
          cx={sx}
          cy={sy}
          r={BOUNDARY_HIT / 2}
          fill="transparent"
          stroke="none"
          style={{ cursor: cornerCursor(corner) }}
        />
      ))}
    </g>
  );
}

function walkOutlineHits(clientX: number, clientY: number, outline: number[][], frozenScale: number) {
  const stack = document.elementsFromPoint(clientX, clientY);
  let corner: { drag: OutlineDrag; cursor: string } | null = null;
  let side: { drag: OutlineDrag; cursor: string } | null = null;
  let seg: { drag: OutlineDrag; cursor: string } | null = null;
  for (const node of stack) {
    const el = node as Element;
    if (!corner && el.closest("[data-outline-corner]")) {
      const hit = startOutlineDrag(el, outline, frozenScale);
      if (hit?.drag.kind === "corner") corner = hit;
    }
    if (!side && el.closest("[data-outline-side]")) {
      const hit = startOutlineDrag(el, outline, frozenScale);
      if (hit?.drag.kind === "side") side = hit;
    }
    if (!seg && el.closest("[data-outline-seg]")) {
      const hit = startOutlineDrag(el, outline, frozenScale);
      if (hit) seg = hit;
    }
  }
  return corner ?? side ?? seg;
}

export function pickOutlineHoverCursor(
  clientX: number,
  clientY: number,
  outline: number[][],
  frozenScale: number,
): string | null {
  return walkOutlineHits(clientX, clientY, outline, frozenScale)?.cursor ?? null;
}

export function pickOutlineDrag(clientX: number, clientY: number, outline: number[][], frozenScale: number) {
  return walkOutlineHits(clientX, clientY, outline, frozenScale);
}

export function spanForResizedOutline(outline: number[][]) {
  return outlineMaxReach(outline);
}