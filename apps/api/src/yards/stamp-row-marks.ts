import type { StoredMark, StoredSpace } from './yard-store.js';

/** Shared driveway, gates, and water labels aligned to a placed stamp row (any yard). */
export function drivewayMarksForRow(
  spaces: StoredSpace[],
  options: { idPrefix?: string; gateCount?: number; waterOnLots?: number } = {},
): StoredMark[] {
  const prefix = options.idPrefix ?? 'plan';
  const gateCount = options.gateCount ?? 3;
  const waterOnLots = options.waterOnLots ?? 2;
  const sorted = [...spaces].sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
  if (!sorted.length) return [];

  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const rowLeft = first.x ?? 0;
  const rowRight = (last.x ?? 0) + last.length;
  const rowW = rowRight - rowLeft;
  const rowTop = first.y ?? 0;
  const roadW = 18;
  const drivewayY = Math.max(0, rowTop - roadW);

  const marks: StoredMark[] = [
    {
      id: `${prefix}-road-drive`,
      category: 'roads',
      shape: 'road_h',
      x: rowLeft,
      y: drivewayY,
      length: rowW,
      width: roadW,
    },
  ];

  for (let g = 0; g < gateCount; g++) {
    const frac = (g + 1) / (gateCount + 1);
    marks.push({
      id: `${prefix}-gate-${g + 1}`,
      category: 'gates',
      shape: 'gate',
      facing: 's',
      x: rowLeft + rowW * frac - 20,
      y: drivewayY + 2,
      length: 40,
      width: 14,
    });
  }

  for (let w = 0; w < Math.min(waterOnLots, sorted.length); w++) {
    const space = sorted[w]!;
    const label = space.label ?? `P-${String(w + 1).padStart(2, '0')}`;
    marks.push({
      id: `${prefix}-water-${label}`,
      category: 'labels',
      shape: 'water',
      text: 'Water',
      x: (space.x ?? 0) + space.length / 2 - 12,
      y: (space.y ?? 0) + space.width / 2 - 12,
      length: 24,
      width: 24,
    });
  }

  marks.push({
    id: `${prefix}-label-drive`,
    category: 'labels',
    shape: 'entrance',
    text: 'Drive',
    x: rowLeft,
    y: Math.max(0, drivewayY - 6),
    length: Math.min(72, Math.max(40, rowW * 0.15)),
    width: 16,
  });

  return marks;
}