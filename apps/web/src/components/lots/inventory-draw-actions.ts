import type { AddedYard, YardSpace } from "./types";
import type { CompassFacing, DrawStamp, YardMark, YardMarkShape } from "./yard-design-types";
import { markHits, markParts, snapSpaceTopLeft } from "./draw-snap";
import { acreBox, acreFeetForYard, gateFacingAt } from "./yard-plan-math";
import { clampLabel, labelOnLand, outlineFeetPoints, roadOnLand, spaceOnLand, yardFeetBox } from "./blank-yard";
import { placedRects, roadStampPlacement, stampBlockedBy, type PlacedRect } from "./inventory-road-place";

export type StampPlacement = {
  x: number;
  y: number;
  length: number;
  width: number;
  valid: boolean;
};

type SpaceRect = { x: number; y: number; length: number; width: number };

/** Lots and lanes stay in the snap list so a new piece sits flush. Gates may sit on a road. */
function snapObstacles(stamp: DrawStamp, peers: PlacedRect[]): SpaceRect[] {
  const list = stamp.category === "gates" ? peers.filter((item) => item.kind !== "roads") : peers;
  return list.map(({ x, y, length, width }) => ({ x, y, length, width }));
}

function orientedSize(stamp: DrawStamp) {
  const size = stampSize(stamp.shape);
  if (stamp.shape === "gate" && (stamp.facing === "e" || stamp.facing === "w")) {
    return { ...size, length: size.width, width: size.length };
  }
  return size;
}

function fitsInBox(box: { wide: number; tall: number }, length: number, width: number) {
  return length <= box.wide + 0.5 && width <= box.tall + 0.5;
}

function stampPlacementAt(
  yard: AddedYard,
  stamp: DrawStamp,
  length: number,
  width: number,
  clickX: number,
  clickY: number,
): StampPlacement {
  const box = yardFeetBox(yard);
  const peers = placedRects(yard);
  const parts = markParts({ ...stamp, length, width });
  const at = snapSpaceTopLeft(clickX, clickY, length, width, box, snapObstacles(stamp, peers), parts, {
    outline: outlineFeetPoints(yard),
    onLand: (x, y) => spaceOnLand(yard, length, width, x, y),
  });
  const rect = { x: at.x, y: at.y, length, width };
  const inBox =
    rect.x >= -0.01 &&
    rect.y >= -0.01 &&
    rect.x + rect.length <= box.wide + 0.01 &&
    rect.y + rect.width <= box.tall + 0.01;
  const onLand =
    stamp.category === "roads"
      ? roadOnLand(yard, rect.length, rect.width, rect.x, rect.y)
      : spaceOnLand(yard, rect.length, rect.width, rect.x, rect.y);
  if (!inBox || !onLand) return { ...rect, valid: false };
  const blocked = parts.some((part) =>
    peers.some((item) => {
      if (!stampBlockedBy(stamp, item)) return false;
      return markHits(
        { x: rect.x + part.dx, y: rect.y + part.dy, length: part.length, width: part.width },
        item,
      );
    }),
  );
  return { ...rect, valid: !blocked };
}

function acreStampFeet(yard: AddedYard, stamp: DrawStamp) {
  const lay = stamp.acreLay === "v" ? "v" : "h";
  const custom =
    stamp.acreLength != null &&
    stamp.acreWidth != null &&
    stamp.acreLength > 0 &&
    stamp.acreWidth > 0
      ? { length: stamp.acreLength, width: stamp.acreWidth }
      : null;
  const acres = stamp.shape === "custom" ? 1 : Number(stamp.shape);
  const span = acreFeetForYard(yard.id, acres, lay, custom);
  return { length: Math.round(span.length), width: Math.round(span.width) };
}

function resolveStampFeet(yard: AddedYard, stamp: DrawStamp, clickX: number, clickY: number) {
  if (stamp.category === "acres") {
    const span = acreStampFeet(yard, stamp);
    return stampPlacementAt(yard, stamp, span.length, span.width, clickX, clickY);
  }
  const size = orientedSize(stamp);
  if (stamp.category === "roads") {
    return roadStampPlacement(yard, stamp, size.length, size.width, clickX, clickY);
  }
  return stampPlacementAt(yard, stamp, size.length, size.width, clickX, clickY);
}

export function placementForStamp(yard: AddedYard, stamp: DrawStamp, clickX: number, clickY: number): StampPlacement {
  const box = yardFeetBox(yard);
  if (stamp.category === "labels") {
    const size = orientedSize(stamp);
    const at = clampLabel(yard, size.length, size.width, clickX - size.length / 2, clickY - size.width / 2);
    const onLand = stamp.shape !== "water" || labelOnLand(yard, size.length, size.width, at.x, at.y);
    return { x: at.x, y: at.y, length: size.length, width: size.width, valid: onLand };
  }
  if (stamp.category === "acres") {
    const span = acreStampFeet(yard, stamp);
    if (!fitsInBox(box, span.length, span.width)) {
      return { x: 0, y: 0, length: span.length, width: span.width, valid: false };
    }
  } else {
    const size = orientedSize(stamp);
    const straight = stamp.shape === "road_h" || stamp.shape === "road_v";
    const fits = straight
      ? Math.min(size.length, size.width) <= Math.min(box.wide, box.tall) + 0.5
      : fitsInBox(box, size.length, size.width);
    if (!fits) {
      return { x: 0, y: 0, length: size.length, width: size.width, valid: false };
    }
  }
  return resolveStampFeet(yard, stamp, clickX, clickY);
}

export function stampSize(shape: YardMarkShape): { length: number; width: number; category: YardMark["category"] } {
  if (shape.startsWith("road_")) {
    if (shape === "road_h") return { category: "roads", length: 96, width: 18 };
    if (shape === "road_v") return { category: "roads", length: 18, width: 96 };
    if (shape === "road_t" || shape.startsWith("road_t") || shape === "road_cross") {
      return { category: "roads", length: 72, width: 72 };
    }
    return { category: "roads", length: 64, width: 64 };
  }
  if (shape === "gate" || shape.startsWith("gate_")) return { category: "gates", length: 40, width: 14 };
  if (shape === "tree_row") return { category: "trees", length: 48, width: 20 };
  if (shape === "tree_single") return { category: "trees", length: 16, width: 16 };
  if (shape === "entrance") return { category: "labels", length: 72, width: 16 };
  if (shape === "water") return { category: "labels", length: 24, width: 24 };
  const span = acreBox(Number(shape));
  return { category: "acres", length: span.length, width: span.width };
}

function gateFromShape(shape: YardMarkShape): CompassFacing | undefined {
  if (shape === "gate_n") return "n";
  if (shape === "gate_e") return "e";
  if (shape === "gate_s") return "s";
  if (shape === "gate_w") return "w";
  return undefined;
}

export function applyDrawStamp(yard: AddedYard, stamp: DrawStamp, x: number, y: number): AddedYard {
  return applyDrawStampPlacement(yard, stamp, placementForStamp(yard, stamp, x, y));
}

export function applyDrawStampPlacement(yard: AddedYard, stamp: DrawStamp, placement: StampPlacement): AddedYard {
  if (!placement.valid) return yard;

  const at = { x: placement.x, y: placement.y };
  const box = yardFeetBox(yard);
  const size = { length: placement.length, width: placement.width, category: stamp.category };

  if (stamp.category === "acres") {
    const custom =
      stamp.acreLength != null && stamp.acreWidth != null && stamp.acreLength > 0 && stamp.acreWidth > 0;
    const longFt = Math.round(placement.length);
    const wideFt = Math.round(placement.width);
    const made: YardSpace = {
      id: `sp-${Date.now()}`,
      use: "other",
      label: custom
        ? `${longFt}×${wideFt} ft`
        : `AC${stamp.shape}`,
      length: longFt,
      width: wideFt,
      status: "available",
      monthlyRate: 0,
      x: at.x,
      y: at.y,
    };
    return { ...yard, spaces: [...(yard.spaces ?? []), made] };
  }

  const picked = stamp.facing ?? gateFromShape(stamp.shape);
  const facing =
    picked ??
    (stamp.category === "gates"
      ? gateFacingAt(at.x, at.y, size.length, size.width, box)
      : undefined);

  const mark: YardMark = {
    id: `mk-${Date.now()}`,
    category: size.category,
    shape: stamp.shape,
    x: at.x,
    y: at.y,
    length: size.length,
    width: size.width,
    facing,
    text: stamp.category === "labels" ? stamp.text ?? "" : undefined,
  };

  return { ...yard, marks: [...(yard.marks ?? []), mark] };
}