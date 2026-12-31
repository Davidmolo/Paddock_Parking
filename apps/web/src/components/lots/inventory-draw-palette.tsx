"use client";

import { useEffect, useState, type DragEvent } from "react";
import { text } from "@/constants/text";
import { cn, formatFeetInput } from "@/lib/utils";
import type { AcreLay, AcreShape, DrawStamp, YardMarkCategory, YardMarkShape } from "./yard-design-types";
import { drawCategoryLabel, drawShapeLabel } from "./inventory-draw-labels";
import { ELWOOD_YARD_ID } from "./yard-plan-math";

const BLANK_DRAG =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const CATEGORIES: YardMarkCategory[] = ["roads", "gates", "acres", "trees", "labels"];

const SHAPES: Record<YardMarkCategory, YardMarkShape[]> = {
  roads: ["road_h", "road_v", "road_ne", "road_nw", "road_se", "road_sw", "road_tn", "road_te", "road_ts", "road_tw", "road_cross"],
  gates: ["gate"],
  acres: ["0.25", "0.5", "1", "2", "3", "4", "5"],
  trees: ["tree_single", "tree_row"],
  labels: ["entrance", "water"],
};

type PaletteProps = {
  yardId?: string;
  category: YardMarkCategory;
  onCategory: (cat: YardMarkCategory) => void;
  stamp: DrawStamp | null;
  onStamp: (stamp: DrawStamp | null) => void;
  labelText: string;
  onLabelText: (value: string) => void;
  onLabelTarget: (id: string | null) => void;
};

export function InventoryDrawPalette({ yardId, category, onCategory, stamp, onStamp, labelText, onLabelText, onLabelTarget }: PaletteProps) {
  const shapes = SHAPES[category] ?? SHAPES.roads;
  const [acreLay, setAcreLay] = useState<AcreLay>("h");
  const [customLong, setCustomLong] = useState("");
  const [customWide, setCustomWide] = useState("");

  useEffect(() => {
    if (stamp?.category !== "acres") return;
    setAcreLay(stamp.acreLay === "v" ? "v" : "h");
    if (stamp.shape !== "custom") {
      setCustomLong("");
      setCustomWide("");
      return;
    }
    setCustomLong(stamp.acreLength != null && stamp.acreLength > 0 ? formatFeetInput(stamp.acreLength) : "");
    setCustomWide(stamp.acreWidth != null && stamp.acreWidth > 0 ? formatFeetInput(stamp.acreWidth) : "");
  }, [stamp?.category, stamp?.shape, stamp?.acreLay, stamp?.acreLength, stamp?.acreWidth]);

  function catalogAcre(shape: AcreShape): DrawStamp {
    return { category: "acres", shape, acreLay };
  }

  function selectCatalogAcre(shape: AcreShape, turnOff: boolean) {
    onLabelTarget(null);
    setCustomLong("");
    setCustomWide("");
    onStamp(turnOff ? null : catalogAcre(shape));
  }

  function pickLay(lay: AcreLay) {
    setAcreLay(lay);
    if (stamp?.category !== "acres") return;
    if (stamp.shape === "custom") {
      const ok = customReady();
      onStamp(
        ok
          ? { category: "acres", shape: "custom", acreLay: lay, acreLength: ok.l, acreWidth: ok.w }
          : { category: "acres", shape: "custom", acreLay: lay },
      );
      return;
    }
    onStamp(catalogAcre(stamp.shape as AcreShape));
  }

  function customReady(long = customLong, wide = customWide) {
    const l = Number(long);
    const w = Number(wide);
    return l > 0 && w > 0 ? { l, w } : null;
  }

  function customStamp(long = customLong, wide = customWide): DrawStamp | null {
    const ok = customReady(long, wide);
    if (!ok) return null;
    return {
      category: "acres",
      shape: "custom",
      acreLay,
      acreLength: ok.l,
      acreWidth: ok.w,
    };
  }

  function pushCustom(long: string, wide: string) {
    setCustomLong(long);
    setCustomWide(wide);
    if (stamp?.category === "acres") onStamp(null);
  }

  function placeCustom() {
    if (stamp?.category === "acres" && stamp.shape === "custom") {
      onStamp(null);
      return;
    }
    const picked = customStamp();
    if (picked) onStamp(picked);
  }

  function pickGate(event: DragEvent, facing: "s" | "e") {
    const picked = { category: "gates" as const, shape: "gate" as const, facing };
    event.dataTransfer.setData("application/x-yard-stamp", JSON.stringify(picked));
    event.dataTransfer.effectAllowed = "move";
    const ghost = new Image();
    ghost.src = BLANK_DRAG;
    event.dataTransfer.setDragImage(ghost, 0, 0);
    onStamp(picked);
  }

  return (
    <aside className="flex w-[min(100%,320px)] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
      <div className="shrink-0 border-b border-[var(--border)] px-4 py-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          {text.blankYard.drawTitle ?? "Inventory draw"}
        </h2>
        <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
          {text.blankYard.drawHint ??
            "Drag a shape onto the yard, or select one and drag on the map."}
        </p>
        {yardId === ELWOOD_YARD_ID ? (
          <p className="mt-2 text-xs leading-5 text-[var(--accent-ink)]">{text.blankYard.elwoodQuarterHint}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1 border-b border-[var(--border)] p-2">
        {CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onCategory(item)}
            className={cn(
              "h-8 rounded-lg px-2.5 text-xs font-semibold",
              category === item
                ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-muted)]",
            )}
          >
            {drawCategoryLabel(item)}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {category === "gates" ? (
          <ul className="grid grid-cols-2 gap-2">
            <GateFace
              label={text.blankYard.gateFaceY}
              alongX={false}
              active={stamp?.shape === "gate" && stamp.facing !== "e" && stamp.facing !== "w"}
              onPick={(event) => pickGate(event, "s")}
              onClick={() => onStamp(stamp?.shape === "gate" && stamp.facing !== "e" && stamp.facing !== "w" ? null : { category: "gates", shape: "gate", facing: "s" })}
            />
            <GateFace
              label={text.blankYard.gateFaceX}
              alongX
              active={stamp?.shape === "gate" && (stamp.facing === "e" || stamp.facing === "w")}
              onPick={(event) => pickGate(event, "e")}
              onClick={() => onStamp(stamp?.shape === "gate" && (stamp.facing === "e" || stamp.facing === "w") ? null : { category: "gates", shape: "gate", facing: "e" })}
            />
          </ul>
        ) : null}
        {category === "labels" ? (
          <label className="mb-3 block text-xs font-semibold text-[var(--ink)]">
            {text.blankYard.labelWords}
            <input
              value={labelText}
              onChange={(event) => onLabelText(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border)] bg-white px-2 text-sm font-medium"
            />
            <span className="mt-1 block font-normal leading-5 text-[var(--muted)]">{text.blankYard.labelHint}</span>
          </label>
        ) : null}
        {category === "acres" ? (
          <div className="mb-3 space-y-3">
            <div className="flex flex-wrap gap-4 text-sm font-semibold text-[var(--ink)]">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-[var(--border)]"
                  checked={acreLay === "h"}
                  onChange={() => pickLay("h")}
                />
                {text.blankYard.acreLayHorizontal}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-[var(--border)]"
                  checked={acreLay === "v"}
                  onChange={() => pickLay("v")}
                />
                {text.blankYard.acreLayVertical}
              </label>
            </div>
            <p className="text-xs leading-5 text-[var(--muted)]">{text.blankYard.acreLayHint}</p>
            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {text.blankYard.acreCustomSize}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  inputMode="decimal"
                  aria-label={text.blankYard.length}
                  placeholder={text.blankYard.length}
                  value={customLong}
                  onChange={(e) => pushCustom(e.target.value, customWide)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-white px-2 text-sm font-medium"
                />
                <input
                  inputMode="decimal"
                  aria-label={text.blankYard.width}
                  placeholder={text.blankYard.width}
                  value={customWide}
                  onChange={(e) => pushCustom(customLong, e.target.value)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-white px-2 text-sm font-medium"
                />
              </div>
              <button
                type="button"
                disabled={!customReady()}
                onClick={placeCustom}
                className={cn(
                  "h-10 w-full rounded-xl border text-sm font-semibold transition",
                  customReady() && stamp?.category === "acres" && stamp.shape === "custom"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45",
                )}
              >
                {text.blankYard.acrePlaceCustom}
              </button>
              <p className="text-xs leading-5 text-[var(--muted)]">{text.blankYard.acrePlaceCustomHint}</p>
            </div>
          </div>
        ) : null}
        {category === "gates" ? null : (
        <ul className="grid grid-cols-2 gap-2">
          {shapes.map((shape) => {
            const picked =
              category === "acres"
                ? catalogAcre(shape as AcreShape)
                : { category, shape, text: category === "labels" ? labelText : undefined };
            const active = stamp?.category === category && stamp.shape === shape;
            return (
              <li key={shape}>
                <button
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-yard-stamp", JSON.stringify(picked));
                    e.dataTransfer.effectAllowed = "move";
                    const ghost = new Image();
                    ghost.src = BLANK_DRAG;
                    e.dataTransfer.setDragImage(ghost, 0, 0);
                    onLabelTarget(null);
                    if (category === "acres") selectCatalogAcre(shape as AcreShape, false);
                    else onStamp(picked);
                  }}
                  onClick={() => {
                    if (category === "acres") selectCatalogAcre(shape as AcreShape, active);
                    else {
                      onLabelTarget(null);
                      onStamp(active ? null : picked);
                    }
                  }}
                  className={cn(
                    "flex h-16 w-full flex-col items-center justify-center rounded-xl border px-2 text-center text-xs font-semibold",
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--accent)]",
                  )}
                >
                  <ShapeIcon category={category} shape={shape} />
                  <span className="mt-1 leading-tight">{drawShapeLabel(shape)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        )}
      </div>
      {stamp ? (
        <p className="border-t border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)]">
          {text.blankYard.drawDragPlace ?? "Drag onto the yard. Green preview = OK · red = blocked."}
        </p>
      ) : (
        <p className="border-t border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)]">
          {text.blankYard.drawPick ?? "Drag a shape from the list onto the yard."}
        </p>
      )}
    </aside>
  );
}

function GateFace({
  label,
  alongX,
  active,
  onPick,
  onClick,
}: {
  label: string;
  alongX: boolean;
  active: boolean;
  onPick: (event: DragEvent) => void;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        draggable
        onDragStart={onPick}
        onClick={onClick}
        className={cn(
          "flex h-16 w-full flex-col items-center justify-center rounded-xl border px-2 text-center text-xs font-semibold",
          active
            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
            : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--accent)]",
        )}
      >
        <svg viewBox="0 0 40 24" className="h-6 w-10" aria-hidden>
          {alongX ? (
            <>
              <rect x="8" y="2" width="24" height="5" fill="#2b3038" />
              <rect x="8" y="17" width="24" height="5" fill="#2b3038" />
            </>
          ) : (
            <>
              <rect x="6" y="4" width="6" height="16" fill="#2b3038" />
              <rect x="28" y="4" width="6" height="16" fill="#2b3038" />
            </>
          )}
        </svg>
        <span className="mt-1 leading-tight">{label}</span>
      </button>
    </li>
  );
}

function ShapeIcon({ category, shape }: { category: YardMarkCategory; shape: YardMarkShape }) {
  if (category === "roads") {
    return (
      <svg viewBox="0 0 40 24" className="h-6 w-10 text-[var(--muted)]" aria-hidden>
        {shape === "road_v" || shape === "road_te" || shape === "road_tw" || shape === "road_cross" ? (
          <rect x="17" y="2" width="6" height="20" fill="currentColor" />
        ) : null}
        {shape === "road_h" || shape === "road_tn" || shape === "road_ts" || shape === "road_t" || shape === "road_cross" ? (
          <rect x="2" y="9" width="36" height="6" fill="currentColor" />
        ) : null}
        {shape === "road_ne" ? (
          <>
            <rect x="4" y="4" width="32" height="6" fill="currentColor" />
            <rect x="30" y="4" width="6" height="16" fill="currentColor" />
          </>
        ) : null}
        {shape === "road_nw" ? (
          <>
            <rect x="4" y="4" width="32" height="6" fill="currentColor" />
            <rect x="4" y="4" width="6" height="16" fill="currentColor" />
          </>
        ) : null}
        {shape === "road_se" ? (
          <>
            <rect x="4" y="14" width="32" height="6" fill="currentColor" />
            <rect x="30" y="4" width="6" height="16" fill="currentColor" />
          </>
        ) : null}
        {shape === "road_sw" ? (
          <>
            <rect x="4" y="14" width="32" height="6" fill="currentColor" />
            <rect x="4" y="4" width="6" height="16" fill="currentColor" />
          </>
        ) : null}
        {shape === "road_tn" ? <rect x="17" y="2" width="6" height="10" fill="currentColor" /> : null}
        {shape === "road_ts" || shape === "road_t" ? <rect x="17" y="12" width="6" height="10" fill="currentColor" /> : null}
        {shape === "road_te" ? <rect x="20" y="9" width="16" height="6" fill="currentColor" /> : null}
        {shape === "road_tw" ? <rect x="4" y="9" width="16" height="6" fill="currentColor" /> : null}
      </svg>
    );
  }
  if (category === "gates") {
    return (
      <svg viewBox="0 0 40 24" className="h-6 w-10" aria-hidden>
        <rect x="6" y="6" width="6" height="12" fill="#2b3038" />
        <rect x="28" y="6" width="6" height="12" fill="#2b3038" />
      </svg>
    );
  }
  if (category === "acres") {
    return <span className="text-sm font-bold tabular-nums">{shape} ac</span>;
  }
  if (category === "labels") {
    if (shape === "water") {
      return (
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500 text-xs font-extrabold text-white">
          W
        </span>
      );
    }
    return null;
  }
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 text-emerald-600" aria-hidden>
      <circle cx="12" cy="8" r="6" fill="currentColor" />
      <rect x="10.5" y="12" width="3" height="8" fill="#8a6a45" />
    </svg>
  );
}