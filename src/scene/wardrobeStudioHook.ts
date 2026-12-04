// The wardrobe studio's driver: `window.__wardrobe`. The same hook serves the Next page
// (`/items/wardrobe`) and the self-contained harness the capture, bake and gate scripts bundle for
// themselves, so a sheet looks the same whoever draws it.
import type { CharacterCombatLoadout, GearItemId } from "@/components/rome-hud/combatCatalog";
import { ROMAN_LOADOUT_PRESETS } from "@/components/rome-hud/combatCatalog";
import { WARDROBE_GEAR_IDS } from "@/components/rome-hud/gearIconSheet";
import { ROMAN_ITEMS } from "@/components/rome-hud/romanItemCatalog";
import type { ItemSet } from "./items/itemKit";
import { WardrobeStage, type WardrobeCell } from "./wardrobeStage";

export interface WardrobeItemInfo {
  id: string;
  name: string;
  category: string;
  /** a wearable piece, drawn from the armoury and not from an item builder */
  gear: boolean;
}

export interface WardrobeReviewHook {
  ready: boolean;
  gearIds: readonly GearItemId[];
  presets: { id: string; loadout: CharacterCombatLoadout }[];
  /** every catalog item in atlas order */
  catalog: WardrobeItemInfo[];
  /** draw a grid of cells; returns the pixel size of the sheet */
  sheet: (cells: WardrobeCell[], cols: number, cellW: number, cellH: number) => { width: number; height: number };
  /** the current frame as a PNG data URL (alpha kept on a transparent stage) */
  png: () => string;
  /** triangle and vertex counts of every piece */
  audit: () => Record<string, number> | null;
  /** fingerprint of every wearable piece's geometry (the gear icon sheet records the one it was baked from) */
  signature: () => string;
  /** make a category module's items drawable */
  registerItems: (set: ItemSet) => void;
  /** catalog items (not gear) that have no builder registered */
  missingItems: (category?: string) => string[];
  /** fingerprint of the registered items' geometry and the gear's, for the item atlas */
  itemSignature: () => string;
}

declare global {
  interface Window {
    __wardrobe?: WardrobeReviewHook;
  }
}

export function installWardrobeHook(canvas: HTMLCanvasElement, opts: { transparent: boolean; ready?: boolean }): { stage: WardrobeStage; hook: WardrobeReviewHook; dispose: () => void } {
  const stage = new WardrobeStage(canvas, { transparent: opts.transparent, pixelRatio: 1 });
  const gear = new Set<string>(WARDROBE_GEAR_IDS);
  const catalog: WardrobeItemInfo[] = ROMAN_ITEMS.map((it) => ({ id: it.id, name: it.name, category: it.category, gear: gear.has(it.id) }));
  const fit = (size: { width: number; height: number }) => {
    canvas.style.width = `${size.width}px`;
    canvas.style.height = `${size.height}px`;
    return size;
  };
  const hook: WardrobeReviewHook = {
    ready: opts.ready ?? true,
    gearIds: WARDROBE_GEAR_IDS,
    presets: ROMAN_LOADOUT_PRESETS.map((p) => ({ id: p.id, loadout: { ...p.equipment, mainHand: p.weapon } as CharacterCombatLoadout })),
    catalog,
    sheet: (cells, cols, cellW, cellH) => fit(stage.renderSheet(cells, cols, cellW, cellH)),
    png: () => canvas.toDataURL("image/png"),
    audit: () => stage.armory.auditAllGeometries(),
    signature: () => stage.geometrySignature(),
    registerItems: (set) => stage.registerItems(set),
    missingItems: (category) => catalog.filter((c) => !c.gear && (!category || c.category === category) && !stage.hasItem(c.id)).map((c) => c.id),
    itemSignature: () => `${stage.geometrySignature()}-${stage.itemSignature(catalog.filter((c) => !c.gear).map((c) => c.id))}`,
  };
  window.__wardrobe = hook;
  return {
    stage,
    hook,
    dispose: () => {
      if (window.__wardrobe === hook) delete window.__wardrobe;
      stage.dispose();
    },
  };
}
