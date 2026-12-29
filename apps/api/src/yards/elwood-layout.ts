import { PHOENIX_925_FULL, PHOENIX_925_SHORT } from '../data/property-display.js';
import type { Lot } from '../data/seed.js';
import {
  ELWOOD_925_LEASE_ACRES,
  QUARTER_ACRE_LOT_FT,
  measuredOutlineSqft,
  outlineMaxReach,
  parseLeaseAcres,
  placeStampRowInOutline,
  scaledOutlineWithLeaseMargin,
  targetParcelSqft,
} from './yard-acre-margin.js';
import type { StoredSpace, StoredYard } from './yard-store.js';
import { writeYard } from './yard-store.js';
import type { YardStore } from './yard-store.js';
import { drivewayMarksForRow } from './stamp-row-marks.js';

export { ELWOOD_925_LEASE_ACRES };

export const ELWOOD_925_ID = 'elwood-925';
/** Google/lease outline at 2.08 ac + David’s eight 0.25 ac row (call layout). */
export const ELWOOD_LAYOUT_REV = 'david-eight-row-v11';

const ADDR = '925 East Elwood Street';
const CITY = 'Phoenix, AZ 85040';
const LOT_COUNT = 8;

const ELWOOD_ROW_SPEC = {
  count: LOT_COUNT,
  lotWidthFt: QUARTER_ACRE_LOT_FT.width,
  lotDepthFt: QUARTER_ACRE_LOT_FT.depth,
} as const;

function scaleSpace(space: StoredSpace, scale: number): StoredSpace {
  return {
    ...space,
    x: (space.x ?? 0) * scale,
    y: (space.y ?? 0) * scale,
    length: space.length * scale,
    width: space.width * scale,
  };
}

function eightLotRowInOutline(outline: number[][], yardLots: Lot[]): StoredSpace[] {
  return placeStampRowInOutline(outline, ELWOOD_ROW_SPEC).map((slot, i) => {
    const lot = yardLots.find((l) => l.id === `e925-${slot.label}` || l.number === slot.label);
    return {
      id: lot?.id ?? `e925-${slot.label}`,
      use: 'other',
      label: slot.label,
      length: slot.length,
      width: slot.width,
      x: slot.x,
      y: slot.y,
      status: lot?.status ?? 'available',
      monthlyRate: lot?.monthlyRate ?? 850,
      customerId: lot?.customerId,
      hasWater: false,
    } satisfies StoredSpace;
  });
}

function legacyElwoodDrawing(yards: StoredYard[]) {
  return (
    yards.find((y) => y.id === 'yard-1795038937271') ??
    yards.find(
      (y) =>
        y.id.startsWith('yard-') &&
        y.kind === 'picture' &&
        (y.outline?.length ?? 0) > 2 &&
        /925/i.test(`${y.address ?? ''} ${y.name ?? ''}`) &&
        /elwood/i.test(`${y.address ?? ''} ${y.name ?? ''}`),
    )
  );
}

/** Move staff’s lease/map yard onto catalog id elwood-925 (shape + extracted lease). */
export function mergeElwood925FromLegacy(state: YardStore): boolean {
  const legacy = legacyElwoodDrawing(state.yards);
  if (!legacy || (legacy.outline?.length ?? 0) < 3) return false;

  const acres = parseLeaseAcres(legacy.lease?.acres) || ELWOOD_925_LEASE_ACRES;
  const legacySpan = legacy.span ?? outlineMaxReach(legacy.outline!);
  const { outline, span } = scaledOutlineWithLeaseMargin(
    legacy.outline!,
    legacySpan,
    acres,
  );

  const yardLots = state.lots.filter((l) => l.propertyId === ELWOOD_925_ID);
  const picked = eightLotRowInOutline(outline, yardLots);
  const marks = drivewayMarksForRow(picked, {
    idPrefix: 'e925',
    gateCount: 3,
    waterOnLots: 0,
  });

  const next: StoredYard = {
    id: ELWOOD_925_ID,
    name: PHOENIX_925_SHORT,
    fullName: PHOENIX_925_FULL,
    address: ADDR,
    city: CITY,
    kind: 'picture',
    length: 0,
    width: 0,
    radius: 0,
    span,
    outline,
    lease: { ...(legacy.lease ?? {}), acres: String(acres), layoutRev: ELWOOD_LAYOUT_REV },
    leaseName: legacy.leaseName,
    leaseFile: legacy.leaseFile,
    spaces: picked,
    marks,
  };

  const at = state.yards.findIndex((y) => y.id === ELWOOD_925_ID);
  if (at === -1) state.yards.push(next);
  else state.yards[at] = next;

  writeYard(state, next);
  return true;
}

/** Fallback strip if no imported polygon exists (empty env only). */
export function layoutElwood925Synthetic(
  lots: Lot[],
  people: { id: string; name: string; phone?: string; leaseStart?: string; leaseEnd?: string }[],
): StoredYard {
  const GOOGLE_REF_SQFT = 75_183;
  const STRIP_ASPECT = 832 / 116;
  const parcelSqft = targetParcelSqft(GOOGLE_REF_SQFT, ELWOOD_925_LEASE_ACRES);
  const parcelWidth = Math.round(Math.sqrt(parcelSqft / STRIP_ASPECT));
  const parcelLength = Math.round(parcelWidth * STRIP_ASPECT);
  const lotW = 104;
  const lotD = 105;
  const yardLots = lots.filter((lot) => lot.propertyId === ELWOOD_925_ID);
  const spaces: StoredSpace[] = Array.from({ length: LOT_COUNT }, (_, i) => {
    const lot = yardLots[i];
    const person = lot?.customerId ? people.find((row) => row.id === lot.customerId) : undefined;
    return {
      id: lot?.id ?? `e925-P-${String(i + 1).padStart(2, '0')}`,
      use: 'other',
      label: `P-${String(i + 1).padStart(2, '0')}`,
      length: lotW,
      width: lotD,
      x: 4 + i * lotW,
      y: 20,
      status: lot?.status ?? 'available',
      monthlyRate: lot?.monthlyRate ?? 850,
      customerId: lot?.customerId,
      customerName: person?.name,
      hasWater: false,
    };
  });
  return {
    id: ELWOOD_925_ID,
    name: PHOENIX_925_SHORT,
    fullName: PHOENIX_925_FULL,
    address: ADDR,
    city: CITY,
    kind: 'square',
    length: parcelLength,
    width: parcelWidth,
    radius: 0,
    span: 0,
    outline: [],
    lease: { acres: String(ELWOOD_925_LEASE_ACRES), layoutRev: 'synthetic-fallback' },
    spaces,
    marks: [],
  };
}

function outlineFeetPoints(yard: StoredYard) {
  const outline = yard.outline ?? [];
  if (outline.length < 3) return [];
  const max = outlineMaxReach(outline);
  const reach = (yard.span ?? 0) > 0 ? yard.span! : max;
  const scale = reach / (max || 1);
  const pts = outline.map(([x, y]) => [x! * scale, y! * scale]);
  const minX = Math.min(...pts.map((p) => p[0]!));
  const minY = Math.min(...pts.map((p) => p[1]!));
  return pts.map(([x, y]) => [x! - minX, y! - minY]);
}

function bandSpanX(pts: number[][], y0: number, y1: number) {
  const xs: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    if (p[1]! >= y0 && p[1]! <= y1) xs.push(p[0]!);
    for (const cut of [y0, (y0 + y1) / 2, y1]) {
      const d0 = p[1]! - cut;
      const d1 = q[1]! - cut;
      if (d0 === 0) xs.push(p[0]!);
      else if (d0 * d1 < 0) xs.push(p[0]! + ((cut - p[1]!) / (q[1]! - p[1]!)) * (q[0]! - p[0]!));
    }
  }
  if (xs.length < 2) return null;
  return { min: Math.min(...xs), max: Math.max(...xs) };
}

/** Keep staff outline/resize; drop water badges and run the drive corner to corner. */
export function tidyElwood925Plan(yard: StoredYard): StoredYard {
  const spaces = (yard.spaces ?? []).map((space) => ({ ...space, hasWater: false }));
  const pts = outlineFeetPoints(yard);
  const marks = (yard.marks ?? [])
    .filter((mark) => mark.shape !== 'water' && !String(mark.id).includes('-water-'))
    .map((mark) => {
      if (!String(mark.id).includes('road-drive') || pts.length < 3) return mark;
      const span = bandSpanX(pts, mark.y, mark.y + mark.width);
      if (!span) return mark;
      const pad = 4;
      return { ...mark, x: span.min - pad, length: span.max - span.min + pad * 2 };
    });
  const road = marks.find((mark) => String(mark.id).includes('road-drive'));
  const placed = road
    ? marks.map((mark) =>
        String(mark.id).includes('label-drive')
          ? { ...mark, x: road.x + 6, y: road.y + Math.max(0, (road.width - mark.width) / 2) }
          : mark,
      )
    : marks;
  return {
    ...yard,
    spaces,
    marks: placed,
    lease: { ...(yard.lease ?? {}), layoutRev: ELWOOD_LAYOUT_REV },
  };
}

export function needsElwood925Refresh(yard?: StoredYard) {
  if (!yard) return true;
  // Staff redraw (move lots, delete road, resize) must survive reload.
  if (
    yard.lease?.layoutRev === ELWOOD_LAYOUT_REV &&
    yard.kind === 'picture' &&
    (yard.outline?.length ?? 0) > 2 &&
    (yard.spaces?.length ?? 0) > 0
  ) {
    return false;
  }
  return true;
}

export function ensureElwood925Layout(state: YardStore): boolean {
  const at = state.yards.findIndex((yard) => yard.id === ELWOOD_925_ID);
  const kept = at === -1 ? undefined : state.yards[at];
  if (!needsElwood925Refresh(kept)) return false;

  if (kept && kept.kind === 'picture' && (kept.outline?.length ?? 0) > 2 && (kept.spaces?.length ?? 0) > 0) {
    const next = tidyElwood925Plan(kept);
    state.yards[at] = next;
    writeYard(state, next);
    return true;
  }

  if (mergeElwood925FromLegacy(state)) return true;

  const plan = layoutElwood925Synthetic(state.lots, state.customers);
  if (at === -1) state.yards.push(plan);
  else state.yards[at] = plan;
  writeYard(state, plan);
  return true;
}

export function isElwood925Yard(id: string) {
  return id === ELWOOD_925_ID;
}

export function isDuplicateElwoodCustomYard(yard: {
  id: string;
  name?: string;
  address?: string;
  fullName?: string;
  archived?: boolean;
}) {
  if (yard.id === ELWOOD_925_ID || yard.archived) return false;
  if (!yard.id.startsWith('yard-')) return false;
  const blob = `${yard.address ?? ''} ${yard.name ?? ''} ${yard.fullName ?? ''}`;
  return /925/i.test(blob) && /elwood/i.test(blob);
}

export function archiveDuplicateElwoodYards(state: YardStore): number {
  let n = 0;
  for (const yard of state.yards) {
    if (!isDuplicateElwoodCustomYard(yard)) continue;
    yard.archived = true;
    writeYard(state, yard);
    n += 1;
  }
  return n;
}