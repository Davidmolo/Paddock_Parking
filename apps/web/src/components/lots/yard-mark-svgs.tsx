import type { YardMark } from "./yard-design-types";
import { iso } from "./yard-plan-math";
import { markParts } from "./draw-snap";

const ROAD = "#5c5f66";
const ROAD_EDGE = "#3d4046";
const LANE = "#cfd5de";
const LANE_EDGE = "#b9c0cb";

function caption(mark: YardMark, x: number, y: number, events: "auto" | "none", size = 14) {
  const words = mark.text?.trim();
  if (!words) return null;
  const [lx, ly] = iso(x, y, SURFACE + 8);
  return (
    <text
      x={lx}
      y={ly}
      textAnchor="middle"
      dominantBaseline="central"
      pointerEvents={events}
      style={{
        font: `700 ${size}px Inter, sans-serif`,
        fill: "#5a6069",
        letterSpacing: "0.6px",
        textTransform: "uppercase",
        paintOrder: "stroke",
        stroke: "#fff",
        strokeWidth: 4.6,
        strokeLinejoin: "round",
      }}
    >
      {words}
    </text>
  );
}

function chain(points: [number, number][], h: number) {
  return points.map(([x, y]) => iso(x, y, h)).map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(" ");
}

const SURFACE = 20;

function roadPoly(corners: [number, number][], fill = ROAD, edge = ROAD_EDGE, events: "auto" | "none" = "auto", width = 0.6) {
  return <polygon points={chain(corners, SURFACE)} fill={fill} stroke={edge} strokeWidth={width} strokeLinejoin="round" pointerEvents={events} />;
}

function postPrism(x: number, y: number, w: number, h: number, events: "auto" | "none") {
  const base: [number, number][] = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  const lift = SURFACE + 30;
  return (
    <g>
      {base.map((point, index) => {
        const next = base[(index + 1) % base.length];
        const low = [iso(point[0], point[1], SURFACE), iso(next[0], next[1], SURFACE)];
        const high = [iso(next[0], next[1], lift), iso(point[0], point[1], lift)];
        return (
          <polygon
            key={index}
            points={[...low, ...high].map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(" ")}
            fill="#171a1f"
            stroke="#171a1f"
            strokeWidth={0.5}
            strokeLinejoin="round"
            pointerEvents={events}
          />
        );
      })}
      <polygon points={chain(base, lift)} fill="#2b3038" stroke="#171a1f" strokeWidth={0.7} strokeLinejoin="round" pointerEvents={events} />
    </g>
  );
}

function gatePosts(corners: [number, number][], events: "auto" | "none") {
  const [a, , c] = corners;
  const x0 = Math.min(a[0], c[0]);
  const y0 = Math.min(a[1], c[1]);
  const x1 = Math.max(a[0], c[0]);
  const y1 = Math.max(a[1], c[1]);
  const wide = x1 - x0;
  const tall = y1 - y0;
  const across = wide >= tall;
  const thick = Math.max(8, Math.min(across ? tall : wide, (across ? wide : tall) * 0.34));
  const posts: [number, number, number, number][] = across
    ? [
        [x0, y0, thick, tall],
        [x1 - thick, y0, thick, tall],
      ]
    : [
        [x0, y0, wide, thick],
        [x0, y1 - thick, wide, thick],
      ];
  return (
    <g>
      {posts.map(([x, y, w, h], index) => (
        <g key={index}>{postPrism(x, y, w, h, events)}</g>
      ))}
    </g>
  );
}

function roadOutline(
  shape: string,
  px: number,
  py: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  arm: number,
): [number, number][] | null {
  const right = px + w;
  const bottom = py + h;
  const half = arm / 2;
  if (shape === "road_ne") return [[px, py], [right, py], [right, bottom], [right - arm, bottom], [right - arm, py + arm], [px, py + arm]];
  if (shape === "road_nw") return [[px, py], [right, py], [right, py + arm], [px + arm, py + arm], [px + arm, bottom], [px, bottom]];
  if (shape === "road_se") return [[right - arm, py], [right, py], [right, bottom], [px, bottom], [px, bottom - arm], [right - arm, bottom - arm]];
  if (shape === "road_sw") return [[px, py], [px + arm, py], [px + arm, bottom - arm], [right, bottom - arm], [right, bottom], [px, bottom]];
  if (shape === "road_t" || shape === "road_ts") {
    return [
      [px, cy - half],
      [right, cy - half],
      [right, cy + half],
      [cx + half, cy + half],
      [cx + half, bottom],
      [cx - half, bottom],
      [cx - half, cy + half],
      [px, cy + half],
    ];
  }
  if (shape === "road_tn") {
    return [
      [px, cy - half],
      [cx - half, cy - half],
      [cx - half, py],
      [cx + half, py],
      [cx + half, cy - half],
      [right, cy - half],
      [right, cy + half],
      [px, cy + half],
    ];
  }
  if (shape === "road_te") {
    return [
      [cx - half, py],
      [cx + half, py],
      [cx + half, cy - half],
      [right, cy - half],
      [right, cy + half],
      [cx + half, cy + half],
      [cx + half, bottom],
      [cx - half, bottom],
    ];
  }
  if (shape === "road_tw") {
    return [
      [cx - half, py],
      [cx + half, py],
      [cx + half, bottom],
      [cx - half, bottom],
      [cx - half, cy + half],
      [px, cy + half],
      [px, cy - half],
      [cx - half, cy - half],
    ];
  }
  if (shape === "road_cross") {
    return [
      [cx - half, py],
      [cx + half, py],
      [cx + half, cy - half],
      [right, cy - half],
      [right, cy + half],
      [cx + half, cy + half],
      [cx + half, bottom],
      [cx - half, bottom],
      [cx - half, cy + half],
      [px, cy + half],
      [px, cy - half],
      [cx - half, cy - half],
    ];
  }
  return null;
}

export function YardMarkGraphic({
  mark,
  boxLeft,
  boxTop,
  upft,
  interactive,
  layer,
  bleed,
}: {
  mark: YardMark;
  boxLeft: number;
  boxTop: number;
  upft: number;
  interactive?: boolean;
  /** Split road drawing so joined roads share one outline with no seam. */
  layer?: "edge" | "fill";
  bleed?: { l: number; r: number; t: number; b: number };
}) {
  const px = boxLeft + mark.x * upft;
  const py = boxTop + mark.y * upft;
  const w = mark.length * upft;
  const h = mark.width * upft;
  const cx = px + w / 2;
  const cy = py + h / 2;
  const key = mark.id;
  const hit = interactive ? "auto" : "none";

  if (mark.category === "roads") {
    const corners: [number, number][] = [
      [px, py],
      [px + w, py],
      [px + w, py + h],
      [px, py + h],
    ];
    const arm = Math.min(18 * upft, Math.min(w, h) * 0.5);
    const shape = roadOutline(mark.shape, px, py, w, h, cx, cy, arm);
    const lane = !shape && mark.id.includes("-lane");
    const fill = lane ? LANE : ROAD;
    const edge = lane ? LANE_EDGE : ROAD_EDGE;
    const outline = (shape ?? corners).map(([x, y]): [number, number] => {
      if (!bleed) return [x, y];
      const dx = x === px ? -bleed.l : x === px + w ? bleed.r : 0;
      const dy = y === py ? -bleed.t : y === py + h ? bleed.b : 0;
      return [x + dx * upft, y + dy * upft];
    });
    if (layer === "edge") {
      return (
        <g key={key} data-road-edge={mark.id} pointerEvents="none">
          {roadPoly(outline, edge, edge, "none", 1.2)}
        </g>
      );
    }
    return (
      <g key={key} data-mark={mark.id} pointerEvents={hit}>
        {hit === "auto" ? <polygon points={chain(outline, SURFACE)} fill="transparent" /> : null}
        {layer === "fill" ? roadPoly(outline, fill, fill, hit, 0.4) : roadPoly(outline, fill, edge, hit)}
        {caption(mark, cx, cy, "none")}
      </g>
    );
  }

  if (mark.category === "gates") {
    const part = markParts(mark)[0]!;
    const gx = px + part.dx * upft;
    const gy = py + part.dy * upft;
    const gw = part.length * upft;
    const gh = part.width * upft;
    const corners: [number, number][] = [
      [gx, gy],
      [gx + gw, gy],
      [gx + gw, gy + gh],
      [gx, gy + gh],
    ];
    return (
      <g key={key} data-mark={mark.id} pointerEvents={hit}>
        {hit === "auto" ? <polygon points={chain(corners, SURFACE)} fill="transparent" /> : null}
        {gatePosts(corners, hit)}
        {caption(mark, cx, cy, "none")}
      </g>
    );
  }

  if (mark.category === "trees") {
    const trees = mark.shape === "tree_row" ? 3 : 1;
    const alongX = w >= h;
    const cellW = alongX ? w / trees : w;
    const cellH = alongX ? h : h / trees;
    const r = Math.min(cellW, cellH) / 2;
    const bed: [number, number][] = [[px, py], [px + w, py], [px + w, py + h], [px, py + h]];
    return (
      <g key={key} data-mark={mark.id} pointerEvents={hit}>
        <polygon points={chain(bed, SURFACE)} fill="#4f8f4a" fillOpacity={0.22} stroke="#3f7a3c" strokeOpacity={0.35} strokeWidth={0.6} strokeLinejoin="round" pointerEvents={hit} />
        {Array.from({ length: trees }, (_, i) => {
          const tx = alongX ? px + cellW * (i + 0.5) : cx;
          const ty = alongX ? cy : py + cellH * (i + 0.5);
          const [bx, by] = iso(tx, ty, SURFACE);
          return (
            <g key={i}>
              <ellipse cx={bx} cy={by} rx={r * 0.8} ry={r * 0.4} fill="rgba(20,32,20,.16)" pointerEvents={hit} />
              <rect x={bx - r * 0.15} y={by - r * 1.2} width={r * 0.3} height={r * 1.2} rx={r * 0.1} fill="#8a6a45" pointerEvents={hit} />
              <circle cx={bx} cy={by - r * 1.35} r={r} fill="#57a052" stroke="#468a42" strokeWidth={0.5} pointerEvents={hit} />
              <circle cx={bx - r * 0.2} cy={by - r * 1.6} r={r * 0.55} fill="#69ba61" pointerEvents="none" />
            </g>
          );
        })}
        {caption(mark, cx, cy, "none")}
      </g>
    );
  }

  if (mark.category === "labels") {
    const box: [number, number][] = [
      [px, py],
      [px + w, py],
      [px + w, py + h],
      [px, py + h],
    ];
    if (mark.shape === "water") {
      const [lx, ly] = iso(cx, cy, SURFACE + 10);
      return (
        <g key={key} data-mark={mark.id} pointerEvents={hit}>
          {hit === "auto" ? <polygon points={chain(box, SURFACE)} fill="transparent" /> : null}
          <circle cx={lx} cy={ly} r={11} fill="#0ea5e9" fillOpacity={0.92} pointerEvents={hit} />
          <text
            x={lx}
            y={ly + 4}
            textAnchor="middle"
            pointerEvents="none"
            style={{ font: "800 11px Inter, sans-serif", fill: "#fff" }}
          >
            W
          </text>
        </g>
      );
    }
    return (
      <g key={key} data-mark={mark.id} pointerEvents={hit}>
        {hit === "auto" ? <polygon points={chain(box, SURFACE)} fill="transparent" /> : null}
        {caption(mark, cx, cy, hit, 22)}
      </g>
    );
  }

  return null;
}