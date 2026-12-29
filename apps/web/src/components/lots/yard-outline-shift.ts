import type { AddedYard } from "./types";
import { outlineMaxReach } from "@/lib/yard-acre-margin";

const UPFT = 1.5;
const CX = 675;
const CY = 500;

function lotOrigin(outline: number[][], span: number) {
  const max = outlineMaxReach(outline);
  const reach = span > 0 ? span : max;
  const scale = (reach * UPFT) / (max || 1);
  let left = Infinity;
  let top = Infinity;
  for (const point of outline) {
    left = Math.min(left, CX + point[0]! * scale);
    top = Math.min(top, CY + point[1]! * scale);
  }
  return { left, top };
}

/** Keep lots and marks on the same ground when a resize moves the outline origin. */
export function yardShiftedForOutline(yard: AddedYard, outline: number[][], span: number): AddedYard {
  if (yard.kind !== "picture" || yard.outline.length < 3 || outline.length < 3) {
    return { ...yard, outline, span };
  }
  const before = lotOrigin(yard.outline, yard.span);
  const after = lotOrigin(outline, span);
  const dx = (before.left - after.left) / UPFT;
  const dy = (before.top - after.top) / UPFT;
  return {
    ...yard,
    outline,
    span,
    spaces: (yard.spaces ?? []).map((space) =>
      space.x == null || space.y == null ? space : { ...space, x: space.x + dx, y: space.y + dy },
    ),
    marks: (yard.marks ?? []).map((mark) => ({ ...mark, x: mark.x + dx, y: mark.y + dy })),
  };
}
