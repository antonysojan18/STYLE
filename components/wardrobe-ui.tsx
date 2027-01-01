"use client";

import { Flame, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import {
  FORMALITY_LABELS,
  STATUS_LABELS,
  inferGarmentKind,
  resolveColorHex,
  type DbStatus,
  type GarmentKind,
  type WardrobeItem,
} from "@/types/wardrobe";

interface GarmentArtProps {
  kind: GarmentKind;
  color: string;
  tone?: number;
  size?: "large" | "small" | "micro";
}

export function GarmentArt({ kind, color, tone = 0, size = "large" }: GarmentArtProps) {
  return (
    <div className={`garment-art garment-art--${size}`} data-tone={tone % 4} aria-hidden="true">
      <svg viewBox="0 0 180 150" className="garment-art__svg" fill="none">
        {(kind === "trousers" || kind === "jeans") && (
          <g className="garment-shadow">
            <path d="M52 30h76l-7 96-26 5-7-60-8 60-27-5-7-96Z" fill={color} />
            <path d="M52 30h76l-3 17H55l-3-17Z" fill="var(--fabric-light)" opacity=".55" />
            <path d="m90 47-2 23m2-23 3 23M57 56l22 4m44-4-22 4" stroke="var(--fabric-seam)" strokeWidth="1.7" opacity=".66" />
            <path d="m76 70-3 44m31-44 4 44" stroke="var(--fabric-seam)" strokeWidth="1.2" opacity=".38" />
          </g>
        )}
        {(kind === "sneakers" || kind === "loafers") && (
          <g className="garment-shadow">
            <path d="M28 94c11-3 22-12 30-28l16 2c5 15 15 21 29 24l42 9c6 2 9 7 8 14l-2 9H37c-8 0-13-5-13-12 0-6 2-12 4-18Z" fill={color} />
            <path d="M28 111c24 6 79 5 124-1 2 0 3 2 3 5v8H38c-8 0-12-5-10-12Z" fill="var(--fabric-light)" />
            <path d="m70 73 18 23m-11-25 17 20m-5-19 15 16" stroke="var(--fabric-seam)" strokeWidth="2" opacity=".64" />
            {kind === "loafers" && <path d="M64 91c15-5 30-4 42 1l-2 7H65l-1-8Z" fill="var(--fabric-light)" opacity=".62" />}
          </g>
        )}
        {kind === "watch" && (
          <g className="garment-shadow">
            <path d="M78 20h24l7 35H71l7-35Zm-7 75h38l-7 35H78l-7-35Z" fill={color} />
            <rect x="59" y="46" width="62" height="58" rx="18" fill="var(--fabric-seam)" />
            <rect x="64" y="50" width="52" height="50" rx="15" fill={color} />
            <circle cx="90" cy="75" r="17" fill="var(--fabric-light)" />
            <path d="M90 62v14l9 5" stroke="var(--fabric-seam)" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {kind === "sunglasses" && (
          <g className="garment-shadow" stroke={color} strokeWidth="8" strokeLinecap="round">
            <path d="M34 59h20m72 0h20M54 60l4 36c1 10 8 16 19 16h5c11 0 17-6 18-17l2-22m0 0 3 22c1 11 7 17 18 17h5c11 0 18-6 19-16l4-36" />
            <path d="M102 72c-2-8-7-13-14-13s-12 5-14 13" />
          </g>
        )}
        {(kind === "tee" || kind === "shirt" || kind === "polo" || kind === "overshirt" || kind === "jacket" || kind === "hoodie") && (
          <g className="garment-shadow">
            <path d="m62 28 17-10h22l17 10 24 13-13 25-16-9 3 78H64l3-78-16 9-13-25 24-13Z" fill={color} />
            <path d="m79 18 11 14 11-14" fill="var(--fabric-light)" opacity=".84" />
            <path d="m90 32 1 98" stroke="var(--fabric-seam)" strokeWidth="1.7" opacity=".58" />
            <path d="M66 74h18v19H66m38-19h18v19h-18" stroke="var(--fabric-seam)" strokeWidth="1.4" opacity=".55" />
            {(kind === "shirt" || kind === "polo" || kind === "overshirt" || kind === "jacket") && <path d="m79 18 11 17 11-17-11 5-11-5Z" fill="var(--fabric-seam)" opacity=".8" />}
            {(kind === "hoodie" || kind === "jacket") && <path d="M77 21c-3-15 23-15 26 0l-4 14H81l-4-14Z" fill={color} stroke="var(--fabric-seam)" strokeWidth="2" />}
            {kind === "overshirt" && <path d="M70 50h14v22H70m26-22h14v22H96" fill="var(--fabric-seam)" opacity=".28" />}
          </g>
        )}
      </svg>
    </div>
  );
}

export function ItemVisual({
  item,
  tone = 0,
  size = "large",
}: {
  item: WardrobeItem;
  tone?: number;
  size?: "large" | "small" | "micro";
}) {
  if (item.image_url) {
    return (
      <img
        src={item.image_url}
        alt={item.name}
        className="wardrobe-photo"
        loading="lazy"
      />
    );
  }
  const kind = item.kind ?? inferGarmentKind(item.name, item.category);
  const color = item.art_color ?? resolveColorHex(item.colors[0]);
  return <GarmentArt kind={kind} color={color} tone={tone} size={size} />;
}

export function WarmthDots({ value }: { value: number }) {
  return (
    <span className="warmth-dots" aria-label={`Warmth rating ${value} of 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Flame key={index} size={11} className={index < value ? "warmth-dots__active" : "warmth-dots__quiet"} />
      ))}
    </span>
  );
}

export function StatusPill({ status }: { status: DbStatus }) {
  const effectiveStatus: DbStatus = status === "laundry" ? "clean" : status;
  const className =
    effectiveStatus === "packed" ? "status-pill--packed" : "status-pill--clean";
  return (
    <span className={`status-pill ${className}`}>
      <span className="status-pill__dot" />
      {STATUS_LABELS[effectiveStatus]}
    </span>
  );
}

export function WardrobeItemCard({
  item,
  onClick,
  onRemove,
  index = 0,
}: {
  item: WardrobeItem;
  onClick: () => void;
  onRemove?: () => void;
  index?: number;
}) {
  const colorHex = item.art_color ?? resolveColorHex(item.colors[0]);
  const primaryColor = item.colors[0] ?? "Warm oat";

  return (
    <motion.div
      role="button"
      tabIndex={0}
      className="closet-item-card glass-panel"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={`Open ${item.name}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 32, delay: Math.min(index * 0.025, 0.18) }}
      whileHover={{ y: -3 }}
    >
      {onRemove && (
        <button
          type="button"
          className="closet-item-card__remove"
          aria-label={`Remove ${item.name}`}
          title={`Remove ${item.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <Trash2 size={13} />
        </button>
      )}
      <div className="closet-item-card__visual">
        <ItemVisual item={item} tone={index} />
      </div>
      <div className="closet-item-card__body">
        <div className="closet-item-card__title-row">
          <h3>{item.name}</h3>
          <span className="wear-count">{item.wear_count}×</span>
        </div>
        <div className="closet-item-card__meta">
          <span className="color-swatch" style={{ backgroundColor: colorHex }} />
          {primaryColor}
          <span className="meta-divider">·</span>
          {FORMALITY_LABELS[item.formality]}
        </div>
        <div className="closet-item-card__foot">
          <WarmthDots value={item.warmth_score} />
        </div>
      </div>
    </motion.div>
  );
}
