"use client";

// Crisp 3D-rendered Roman prop icon sourced from the packed Blender 5.0 WebP sprite atlas.
// Scales cleanly to any slot size (16px inline resident inventory badges up to 120px inspector hero cards)
// using pure CSS background-position/background-size with zero extra network requests after atlas load.
import React from "react";
import { GEAR_ICON_SHEET, getGearIconCell } from "./gearIconSheet";
import { Icon, type IconName } from "./icons";
import {
  getItemAtlasCell,
  resolveItemIconId,
  ROMAN_ITEM_ATLAS,
  ROMAN_ITEM_BY_ID,
  type RomanItemRarity,
} from "./romanItemCatalog";

export interface ItemIconProps {
  /** Exact RomanItemId or any inventory/combat/quest/livingWorld item ID. */
  itemId?: string;
  /** Optional item name for intelligent living-world item matching. */
  name?: string;
  /** Optional economy goodId (grain, wine, oil, meat, pottery, etc.). */
  goodId?: string;
  /** Optional current historical year for era-accurate icon disambiguation (e.g. Iron Age vs Imperial). */
  year?: number;
  /** Optional legacy SVG IconName fallback. */
  fallbackIcon?: IconName;
  /** Rendered width & height in CSS pixels. */
  size?: number;
  /** Show subtle rarity rim/aura tint when displaying in larger showcase frames. */
  showRarityGlow?: boolean;
  className?: string;
  title?: string;
}

const RARITY_GLOW: Record<RomanItemRarity, string> = {
  common: "none",
  uncommon: "drop-shadow(0 0 4px rgba(130, 185, 132, 0.35))",
  rare: "drop-shadow(0 0 6px rgba(108, 166, 224, 0.48))",
  imperial: "drop-shadow(0 0 7px rgba(232, 188, 86, 0.62))",
};

export function ItemIcon({
  itemId,
  name,
  goodId,
  year,
  fallbackIcon,
  size = 36,
  showRarityGlow = false,
  className,
  title,
}: ItemIconProps) {
  const resolvedId = resolveItemIconId({
    id: itemId,
    name,
    goodId,
    icon: fallbackIcon,
    year,
  });
  // Wearable gear is drawn from the mesh the figure wears (the gear sheet), never from a look-alike.
  const gearCell = (itemId ? getGearIconCell(itemId) : null) ?? getGearIconCell(resolvedId);
  if (gearCell) {
    const gearDef = ROMAN_ITEM_BY_ID[itemId && getGearIconCell(itemId) ? itemId : resolvedId];
    const gx = GEAR_ICON_SHEET.cols > 1 ? (gearCell.col / (GEAR_ICON_SHEET.cols - 1)) * 100 : 0;
    const gy = GEAR_ICON_SHEET.rows > 1 ? (gearCell.row / (GEAR_ICON_SHEET.rows - 1)) * 100 : 0;
    return (
      <span
        className={className ? `rh-item-sprite rh-gear-sprite ${className}` : "rh-item-sprite rh-gear-sprite"}
        role="img"
        aria-label={title ?? gearDef?.name ?? name ?? resolvedId}
        title={title}
        data-item-id={itemId && getGearIconCell(itemId) ? itemId : resolvedId}
        data-rarity={gearDef?.rarity}
        style={{
          display: "inline-block",
          flex: "none",
          width: `${size}px`,
          height: `${size}px`,
          backgroundImage: `url(${GEAR_ICON_SHEET.url})`,
          backgroundRepeat: "no-repeat",
          backgroundSize: `${GEAR_ICON_SHEET.cols * 100}% ${GEAR_ICON_SHEET.rows * 100}%`,
          backgroundPosition: `${gx.toFixed(4)}% ${gy.toFixed(4)}%`,
        }}
      />
    );
  }

  const cell = getItemAtlasCell(resolvedId);

  if (!cell) {
    return <Icon name={fallbackIcon ?? "sack"} size={size} className={className} />;
  }

  const def = ROMAN_ITEM_BY_ID[resolvedId];
  const xPct = (cell.col / (ROMAN_ITEM_ATLAS.cols - 1)) * 100;
  const yPct = (cell.row / (ROMAN_ITEM_ATLAS.rows - 1)) * 100;
  const rarityFilter = showRarityGlow && def ? RARITY_GLOW[def.rarity] : undefined;

  return (
    <span
      className={className ? `rh-item-sprite ${className}` : "rh-item-sprite"}
      role="img"
      aria-label={title ?? def?.name ?? name ?? resolvedId}
      title={title}
      data-item-id={resolvedId}
      data-rarity={def?.rarity}
      style={{
        display: "inline-block",
        flex: "none",
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${ROMAN_ITEM_ATLAS.url})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${ROMAN_ITEM_ATLAS.cols * 100}% ${ROMAN_ITEM_ATLAS.rows * 100}%`,
        backgroundPosition: `${xPct.toFixed(4)}% ${yPct.toFixed(4)}%`,
        filter: rarityFilter && rarityFilter !== "none" ? rarityFilter : undefined,
      }}
    />
  );
}
