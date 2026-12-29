export const SQFT_PER_ACRE = 43_560;

/** Map-only yard (no lease acres yet): never hug raw Google under-count. */
export const MAP_ONLY_UPLIFT = 1.2;

/** Standard 0.25 ac stamp on inventory plans (feet). */
export const QUARTER_ACRE_LOT_FT = { width: 104, depth: 105 };

export type StampRowSpec = {
  count: number;
  lotWidthFt: number;
  lotDepthFt: number;
  padX?: number;
  rowY?: number;
  widthFrac?: number;
  heightFrac?: number;
  originYFrac?: number;
};

export function outlineMaxReach(outline: number[][]): number {
  if (outline.length < 1) return 0;
  return Math.max(...outline.map((p) => Math.hypot(p[0]!, p[1]!)));
}

/** Map/picture outline in plan feet — span is longest reach from origin when set. */
export function measuredOutlineSqft(outline: number[][], span: number): number {
  if (outline.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    sum += outline[i]![0]! * outline[j]![1]! - outline[j]![0]! * outline[i]![1]!;
  }
  const raw = Math.abs(sum) / 2;
  const max = outlineMaxReach(outline);
  if (!(max > 0)) return raw;
  const reach = span > 0 ? span : max;
  const k = reach / max;
  return raw * k * k;
}

export function parseLeaseAcres(raw?: string): number {
  if (!raw?.trim()) return 0;
  const n = Number(raw.replace(/,/g, "").trim());
  return n > 0 ? n : 0;
}

function mapOnlyTargetSqft(mapSqft: number): number {
  return mapSqft > 0 ? mapSqft * MAP_ONLY_UPLIFT : 0;
}

/**
 * Drawable parcel sq ft for any yard. Shape from map; acres from lease when set.
 * Lease + map: lease acres plus gap when map is smaller — never below lease or uplifted map.
 */
export function targetParcelSqft(measuredSqft: number, leaseAcres: number): number {
  const mapSqft = measuredSqft > 0 ? measuredSqft : 0;
  const leaseSqft = leaseAcres > 0 ? leaseAcres * SQFT_PER_ACRE : 0;

  if (leaseSqft > 0 && mapSqft > 0) {
    const leaseLed = leaseSqft + Math.max(0, leaseSqft - mapSqft);
    return Math.max(leaseLed, leaseSqft, mapOnlyTargetSqft(mapSqft));
  }
  if (leaseSqft > 0) return leaseSqft;
  if (mapSqft > 0) return mapOnlyTargetSqft(mapSqft);
  return 0;
}

export function sqftFromAcres(acres: number): number {
  return acres * SQFT_PER_ACRE;
}

export function drawableAcres(measuredSqft: number, leaseAcres: number): number {
  const sqft = targetParcelSqft(measuredSqft, leaseAcres);
  if (!(sqft > 0)) return 0;
  return Math.round((sqft / SQFT_PER_ACRE) * 100) / 100;
}

export function parcelAreaScale(measuredSqft: number, leaseAcres: number): number {
  const target = targetParcelSqft(measuredSqft, leaseAcres);
  if (!(measuredSqft > 0) || !(target > 0)) return 1;
  const scale = Math.sqrt(target / measuredSqft);
  return scale >= 1 ? scale : 1;
}

export function scaleOutlineFromCentroid(pts: number[][], scale: number): number[][] {
  if (Math.abs(scale - 1) < 0.001 || pts.length < 3) return pts;
  const cx = pts.reduce((s, pt) => s + pt[0], 0) / pts.length;
  const cy = pts.reduce((s, pt) => s + pt[1], 0) / pts.length;
  return pts.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale]);
}

/** How much a stamp row fits in outline bbox (1 = full nominal lot size fits). */
export function rowFitInOutline(outline: number[][], spec: StampRowSpec): number {
  const xs = outline.map((p) => p[0]!);
  const ys = outline.map((p) => p[1]!);
  const innerW = Math.max(...xs) - Math.min(...xs);
  const innerH = Math.max(...ys) - Math.min(...ys);
  const padX = spec.padX ?? 4;
  const rowY = spec.rowY ?? 20;
  const rowW = padX * 2 + spec.count * spec.lotWidthFt;
  const rowH = rowY + spec.lotDepthFt + 12;
  const wFrac = spec.widthFrac ?? 0.88;
  const hFrac = spec.heightFrac ?? 0.5;
  if (!(innerW > 0) || !(innerH > 0)) return 0;
  return Math.min((innerW * wFrac) / rowW, (innerH * hFrac) / rowH);
}

/** Scale polygon for lease margin; optionally grow until stamp row is not shrunk (fit ≥ 1). */
/** Lease/map margin on the polygon only — never stretch acreage to fit a row. */
export function scaledOutlineWithLeaseMargin(
  outline: number[][],
  span: number,
  leaseAcres: number,
): { outline: number[][]; span: number; scale: number } {
  const measured = measuredOutlineSqft(outline, span);
  const scale = parcelAreaScale(measured, leaseAcres);
  const scaled = scaleOutlineFromCentroid(outline, scale);
  return { outline: scaled, span: outlineMaxReach(scaled), scale };
}

export function sitePlanDisplaySqft(
  outline: number[][],
  span: number,
  leaseAcres: number,
): number {
  const reach = span > 0 ? span : outlineMaxReach(outline);
  const measured = measuredOutlineSqft(outline, reach);
  if (leaseAcres > 0) return targetParcelSqft(measured, leaseAcres);
  return measured;
}

function chordAtY(outline: number[][], y: number): Array<[number, number]> {
  const xs: number[] = [];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = outline[i]!;
    const [x2, y2] = outline[(i + 1) % n]!;
    if (y1 === y2) continue;
    const lo = Math.min(y1!, y2!);
    const hi = Math.max(y1!, y2!);
    if (y < lo || y > hi) continue;
    const x = x1! + ((y - y1!) * (x2! - x1!)) / (y2! - y1!);
    xs.push(x);
  }
  xs.sort((a, b) => a - b);
  const spans: Array<[number, number]> = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    spans.push([xs[i]!, xs[i + 1]!]);
  }
  return spans;
}

function bestRowChord(outline: number[][], spec: StampRowSpec) {
  const padX = spec.padX ?? 4;
  const rowY = spec.rowY ?? 20;
  const rowW = padX * 2 + spec.count * spec.lotWidthFt;
  const rowBand = rowY + spec.lotDepthFt + 8;
  const ys = outline.map((p) => p[1]!);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys) - rowBand;
  let best: { y: number; left: number; width: number } | null = null;
  for (let y = minY; y <= maxY; y += 4) {
    for (const [left, right] of chordAtY(outline, y)) {
      const width = right - left;
      if (width < rowW) continue;
      if (!best || width > best.width) best = { y, left, width };
    }
  }
  return best;
}

export type StampRowSlot = {
  id: string;
  label: string;
  length: number;
  width: number;
  x: number;
  y: number;
};

/** Place a row on the widest interior chord of the polygon (inside the blue outline). */
export function placeStampRowInOutline(outline: number[][], spec: StampRowSpec): StampRowSlot[] {
  const padX = spec.padX ?? 4;
  const rowY = spec.rowY ?? 20;
  const rowW = padX * 2 + spec.count * spec.lotWidthFt;
  const chord = bestRowChord(outline, spec);
  const xs = outline.map((p) => p[0]!);
  const ys = outline.map((p) => p[1]!);
  const innerW = Math.max(...xs) - Math.min(...xs);
  const innerH = Math.max(...ys) - Math.min(...ys);

  const fit = chord
    ? Math.min(1.15, (chord.width - padX * 2) / (spec.count * spec.lotWidthFt))
    : Math.max(0.85, rowFitInOutline(outline, spec));
  const lotScale = Math.max(1, Math.min(fit, 1.15));

  const bandY =
    chord?.y ??
    Math.min(...ys) + innerH * (spec.originYFrac ?? 0.38);
  const originX = chord
    ? chord.left + (chord.width - rowW * lotScale) / 2
    : Math.min(...xs) + (innerW - rowW * lotScale) / 2;
  const lotY = bandY + rowY * lotScale;

  return Array.from({ length: spec.count }, (_, i) => ({
    id: `row-${i}`,
    label: `P-${String(i + 1).padStart(2, "0")}`,
    length: spec.lotWidthFt * lotScale,
    width: spec.lotDepthFt * lotScale,
    x: originX + (padX + i * spec.lotWidthFt) * lotScale,
    y: lotY,
  }));
}