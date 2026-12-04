"use client";

// Minecraft-style Equipment & Armory panel (4 Armor Slots + Main Hand + Off-Hand + 9-slot Hotbar
// + Roman Armory Locker) and the Colosseum / Battle Arena launcher panel.
import React, { useMemo, useState } from "react";
import {
  ARMOR_BY_ID,
  COLOSSEUM_WAVES,
  COMBAT_ARCHETYPES,
  computeCombatStats,
  gearPurchaseCost,
  isArmorItemId,
  isGearItemId,
  isOffHandId,
  isWeaponId,
  OFFHAND_BY_ID,
  presetOwnedCount,
  ROMAN_ARMORS,
  ROMAN_LOADOUT_PRESETS,
  ROMAN_OFFHANDS,
  ROMAN_WEAPONS,
  WEAPON_BY_ID,
  type ArenaMatchKind,
  type ArmorItemId,
  type ArmorSlot,
  type CharacterCombatLoadout,
  type GearItemId,
  type LoadoutPreset,
  type OffHandId,
  type PlayerEquipmentState,
  type WeaponId,
} from "./combatCatalog";
import { resolveArenaBounds, type CombatHudSnapshot } from "./combatSystem";
import type { HudApi, ViewMode } from "./hudTypes";
import { Icon, type IconName } from "./icons";
import { GEAR_SHORT_NAME } from "./gearIconSheet";
import { ItemIcon } from "./ItemIcon";
import { WardrobeFigure } from "./WardrobeFigure";
import type { InventoryItem } from "./quests";
import {
  formatRomanItemPrice,
  ROMAN_ITEM_BY_ID,
  ROMAN_ITEM_CATEGORIES,
  ROMAN_ITEMS,
  romanItemsForYear,
  type RomanItemCategory,
  type RomanItemDef,
} from "./romanItemCatalog";
import {
  gearFindHintText,
  gearFindLocation,
  type WorldGearCacheView,
} from "./worldGearCaches";

type ArmoryTab = "all" | "weapons" | "armor" | "shields" | "satchel" | "find" | "catalog";

const TOTAL_COMBAT_GEAR = ROMAN_WEAPONS.length + ROMAN_OFFHANDS.length + ROMAN_ARMORS.length;

function formatEraSpan(from: number, to: number): string {
  const f = from < 0 ? `${Math.abs(from)} BC` : `AD ${from}`;
  const t = to < 0 ? `${Math.abs(to)} BC` : `AD ${to}`;
  return `${f} – ${t}`;
}

const ARMOR_SLOTS: readonly {
  slot: ArmorSlot;
  label: string;
  emptyIcon: IconName;
}[] = [
  { slot: "head", label: "Helm", emptyIcon: "helmet" },
  { slot: "chest", label: "Cuirass", emptyIcon: "cuirass" },
  { slot: "legs", label: "Belt", emptyIcon: "greaves" },
  { slot: "feet", label: "Boots", emptyIcon: "boots" },
];

export interface EquipmentPanelProps {
  year?: number;
  purse: number;
  coinLabel: string;
  equipment: PlayerEquipmentState;
  hotbar: (string | null)[];
  activeSlot: number;
  ownedGear: ReadonlySet<GearItemId>;
  satchelItems: InventoryItem[];
  worldCaches: readonly WorldGearCacheView[];
  onSelectSlot: (slotIndex: number) => void;
  onEquipArmor: (slot: ArmorSlot, id: ArmorItemId | null) => void;
  onEquipOffHand: (id: OffHandId | null) => void;
  onAssignHotbar: (slotIndex: number, itemId: string | null) => void;
  onApplyPreset: (preset: LoadoutPreset) => void;
  onConsumeItem: (itemId: string) => void;
  onBuyGear: (id: GearItemId) => void;
  onLocateCache: (cacheId?: string) => void;
  onBuyCatalogItem?: (item: RomanItemDef, cost: number) => void;
}

export function EquipmentPanel({
  year = 120,
  purse,
  coinLabel,
  equipment,
  hotbar,
  activeSlot,
  ownedGear,
  satchelItems,
  worldCaches,
  onSelectSlot,
  onEquipArmor,
  onEquipOffHand,
  onAssignHotbar,
  onApplyPreset,
  onConsumeItem,
  onBuyGear,
  onLocateCache,
  onBuyCatalogItem,
}: EquipmentPanelProps) {
  const [tab, setTab] = useState<ArmoryTab>("all");
  const [catalogCat, setCatalogCat] = useState<"all" | RomanItemCategory>("all");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [eraOnly, setEraOnly] = useState(false);
  const activeHotbarId = hotbar[activeSlot] ?? null;
  const activeWeaponId: WeaponId | null =
    activeHotbarId && isWeaponId(activeHotbarId) ? activeHotbarId : null;

  const [inspectedId, setInspectedId] = useState<string | null>(
    activeWeaponId ?? equipment.chest ?? satchelItems[0]?.id ?? null
  );

  const stats = useMemo(
    () => computeCombatStats(equipment, activeWeaponId),
    [equipment, activeWeaponId]
  );

  const satchelById = useMemo(
    () => new Map(satchelItems.map((it) => [it.id, it])),
    [satchelItems]
  );

  let quickConsumable: { satchel: InventoryItem; def: RomanItemDef } | null = null;
  for (const s of satchelItems) {
    if (s.qty <= 0) continue;
    const def = ROMAN_ITEM_BY_ID[s.id];
    if (def?.consumable) {
      quickConsumable = { satchel: s, def };
      break;
    }
  }

  const eraCatalogCount = useMemo(() => romanItemsForYear(year).length, [year]);

  const getItemMeta = (
    id: string | null
  ): {
    id: string;
    name: string;
    latin?: string;
    icon: IconName;
    note: string;
    tag: string;
    kind: "weapon" | "offhand" | "armor" | "satchel" | "catalog";
    statsLine?: string;
    metaLine?: string;
    propSource?: string;
    rarity?: RomanItemDef["rarity"];
    consumable?: RomanItemDef["consumable"];
    catalogDef?: RomanItemDef;
    qty?: number;
  } | null => {
    if (!id) return null;
    const cat = ROMAN_ITEM_BY_ID[id];
    const sat = satchelById.get(id);
    const metaLine = cat
      ? `${formatRomanItemPrice(cat.valueAs, year)} · ${cat.weightKg} kg · ${formatEraSpan(cat.eraFrom, cat.eraTo)}`
      : undefined;

    if (isWeaponId(id)) {
      const w = WEAPON_BY_ID[id];
      return {
        id: w.id,
        name: w.name,
        latin: w.latin,
        icon: w.icon,
        note: w.note,
        tag: w.tier,
        kind: "weapon",
        rarity: cat?.rarity,
        metaLine,
        propSource: cat?.propSource,
        catalogDef: cat,
        statsLine: `${w.damage} DMG · ${w.reach.toFixed(1)} m reach · ${w.cooldown.toFixed(2)} s${w.rangedMode ? ` · Ranged ${w.rangedDamage}` : ""}${w.shieldBreak >= 0.45 ? " · Shield Breaker" : ""}`,
      };
    }
    if (isOffHandId(id)) {
      const o = OFFHAND_BY_ID[id];
      return {
        id: o.id,
        name: o.name,
        latin: o.latin,
        icon: o.icon,
        note: o.note,
        tag: o.tier,
        kind: "offhand",
        rarity: cat?.rarity,
        metaLine,
        propSource: cat?.propSource,
        catalogDef: cat,
        statsLine: o.isNet
          ? "Right-Click casts weighted snare net (3.5 s hold)"
          : `Blocks ${Math.round(o.blockPct * 100)}% frontal damage · +${o.armorBonus} Armor`,
      };
    }
    if (isArmorItemId(id)) {
      const a = ARMOR_BY_ID[id];
      return {
        id: a.id,
        name: a.name,
        latin: a.latin,
        icon: a.icon,
        note: a.note,
        tag: `${a.slot.toUpperCase()} · ${a.tier}`,
        kind: "armor",
        rarity: cat?.rarity,
        metaLine,
        propSource: cat?.propSource,
        catalogDef: cat,
        statsLine: `+${a.defense} Armor · ${Math.round(a.poise * 100)}% Poise${a.mobility !== 0 ? ` · ${a.mobility > 0 ? "+" : ""}${Math.round(a.mobility * 100)}% Speed` : ""}`,
      };
    }
    if (sat) {
      return {
        id: sat.id,
        name: sat.name,
        latin: cat?.latin,
        icon: sat.icon,
        note: sat.note,
        tag: cat?.consumable
          ? `${cat.subcategory} (+${cat.consumable.hp} HP)`
          : cat?.subcategory ?? "Satchel",
        kind: "satchel",
        rarity: cat?.rarity,
        metaLine,
        propSource: cat?.propSource,
        consumable: cat?.consumable,
        catalogDef: cat,
        qty: sat.qty,
      };
    }
    if (cat) {
      const catMeta = ROMAN_ITEM_CATEGORIES.find((c) => c.id === cat.category);
      return {
        id: cat.id,
        name: cat.name,
        latin: cat.latin,
        icon: catMeta?.fallbackIcon ?? "sack",
        note: cat.note,
        tag: `${cat.subcategory} · ${cat.rarity}`,
        kind: "catalog",
        rarity: cat.rarity,
        metaLine,
        propSource: cat.propSource,
        consumable: cat.consumable,
        catalogDef: cat,
        statsLine: cat.consumable
          ? `Restores +${cat.consumable.hp} HP${cat.consumable.stamina ? ` · +${cat.consumable.stamina} Stamina` : ""}`
          : undefined,
      };
    }
    return null;
  };

  const gridEntries = useMemo(() => {
    const list: {
      id: string;
      icon: IconName;
      label: string;
      badge?: string;
      equipped?: boolean;
      locked?: boolean;
      rarity?: RomanItemDef["rarity"];
      isCatalogBrowse?: boolean;
    }[] = [];

    if (tab === "find") {
      for (const w of ROMAN_WEAPONS) {
        const owned = ownedGear.has(w.id);
        list.push({
          id: w.id,
          icon: w.icon,
          label: w.name,
          badge: owned ? "OWN" : `${gearPurchaseCost(w.id)}`,
          equipped: activeWeaponId === w.id,
          locked: !owned,
          rarity: ROMAN_ITEM_BY_ID[w.id]?.rarity,
          isCatalogBrowse: !owned,
        });
      }
      for (const o of ROMAN_OFFHANDS) {
        const owned = ownedGear.has(o.id);
        list.push({
          id: o.id,
          icon: o.icon,
          label: o.name,
          badge: owned ? "OWN" : `${gearPurchaseCost(o.id)}`,
          equipped: equipment.offHand === o.id,
          locked: !owned,
          rarity: ROMAN_ITEM_BY_ID[o.id]?.rarity,
          isCatalogBrowse: !owned,
        });
      }
      for (const a of ROMAN_ARMORS) {
        const owned = ownedGear.has(a.id);
        list.push({
          id: a.id,
          icon: a.icon,
          label: a.name,
          badge: owned ? "OWN" : `${gearPurchaseCost(a.id)}`,
          equipped: equipment[a.slot] === a.id,
          locked: !owned,
          rarity: ROMAN_ITEM_BY_ID[a.id]?.rarity,
          isCatalogBrowse: !owned,
        });
      }
      return list;
    }

    if (tab === "catalog") {
      const q = catalogQuery.trim().toLowerCase();
      const yr = Math.round(year);
      for (const it of ROMAN_ITEMS) {
        if (catalogCat !== "all" && it.category !== catalogCat) continue;
        if (eraOnly && (yr < it.eraFrom || yr > it.eraTo)) continue;
        if (
          q &&
          !it.name.toLowerCase().includes(q) &&
          !it.latin.toLowerCase().includes(q) &&
          !it.subcategory.toLowerCase().includes(q) &&
          !it.note.toLowerCase().includes(q) &&
          !it.id.toLowerCase().includes(q)
        ) {
          continue;
        }
        const sat = satchelById.get(it.id);
        const gearId = isGearItemId(it.id) ? it.id : null;
        const isOwnedGear = gearId !== null && ownedGear.has(gearId);
        list.push({
          id: it.id,
          icon: ROMAN_ITEM_CATEGORIES.find((c) => c.id === it.category)?.fallbackIcon ?? "sack",
          label: it.name,
          badge:
            sat && sat.qty > 0
              ? `×${sat.qty}`
              : isOwnedGear
                ? "OWN"
                : gearId !== null
                  ? `${gearPurchaseCost(gearId)}`
                  : it.consumable
                    ? `+${it.consumable.hp}`
                    : undefined,
          equipped:
            activeWeaponId === it.id ||
            equipment.offHand === it.id ||
            activeHotbarId === it.id ||
            (isArmorItemId(it.id) && equipment[ARMOR_BY_ID[it.id].slot] === it.id),
          locked: gearId !== null && !isOwnedGear,
          rarity: it.rarity,
          isCatalogBrowse: true,
        });
      }
      return list;
    }

    if (tab === "all" || tab === "weapons") {
      for (const w of ROMAN_WEAPONS) {
        if (!ownedGear.has(w.id)) continue;
        const onBar = hotbar.indexOf(w.id);
        list.push({
          id: w.id,
          icon: w.icon,
          label: w.name,
          badge: onBar >= 0 ? `#${onBar + 1}` : `${Math.round(w.damage)}`,
          equipped: activeWeaponId === w.id,
          rarity: ROMAN_ITEM_BY_ID[w.id]?.rarity,
        });
      }
    }
    if (tab === "all" || tab === "shields") {
      for (const o of ROMAN_OFFHANDS) {
        if (!ownedGear.has(o.id)) continue;
        list.push({
          id: o.id,
          icon: o.icon,
          label: o.name,
          badge: o.isNet ? "NET" : `${Math.round(o.blockPct * 100)}%`,
          equipped: equipment.offHand === o.id,
          rarity: ROMAN_ITEM_BY_ID[o.id]?.rarity,
        });
      }
    }
    if (tab === "all" || tab === "armor") {
      for (const a of ROMAN_ARMORS) {
        if (!ownedGear.has(a.id)) continue;
        list.push({
          id: a.id,
          icon: a.icon,
          label: a.name,
          badge: `+${a.defense}`,
          equipped: equipment[a.slot] === a.id,
          rarity: ROMAN_ITEM_BY_ID[a.id]?.rarity,
        });
      }
    }
    if (tab === "all" || tab === "satchel") {
      for (const s of satchelItems) {
        list.push({
          id: s.id,
          icon: s.icon,
          label: s.name,
          badge: s.qty > 1 ? String(s.qty) : undefined,
          equipped: activeHotbarId === s.id,
          rarity: ROMAN_ITEM_BY_ID[s.id]?.rarity,
        });
      }
    }
    return list;
  }, [tab, catalogCat, catalogQuery, eraOnly, year, ownedGear, hotbar, activeWeaponId, equipment, satchelItems, satchelById, activeHotbarId]);

  const handleGridClick = (id: string, isCatalogBrowse?: boolean) => {
    setInspectedId(id);
    if (isCatalogBrowse) {
      // In the 240-item Compendium, clicking inspects first without clobbering equipped slots!
      return;
    }
    if (isArmorItemId(id)) {
      const def = ARMOR_BY_ID[id];
      const next = equipment[def.slot] === id ? null : id;
      onEquipArmor(def.slot, next);
      return;
    }
    if (isOffHandId(id)) {
      onEquipOffHand(equipment.offHand === id ? null : id);
      return;
    }
    // Weapon or satchel provision: select if already on hotbar, otherwise place into active slot!
    const existing = hotbar.indexOf(id);
    if (existing >= 0) {
      onSelectSlot(existing);
    } else {
      onAssignHotbar(activeSlot, id);
    }
  };

  const inspected = getItemMeta(inspectedId ?? activeHotbarId ?? equipment.chest);

  // The figure wears exactly this: the four armour slots, the left hand, and the weapon on the active bar slot.
  const wornLoadout = useMemo<CharacterCombatLoadout>(
    () => ({ ...equipment, mainHand: activeWeaponId }),
    [equipment, activeWeaponId]
  );
  const wornKitName = useMemo(() => {
    const worn = [equipment.head, equipment.chest, equipment.legs, equipment.feet, equipment.offHand, activeWeaponId].filter(Boolean).length;
    if (worn === 0) return "In your tunic";
    const preset = ROMAN_LOADOUT_PRESETS.find(
      (p) =>
        p.weapon === activeWeaponId &&
        p.equipment.head === equipment.head &&
        p.equipment.chest === equipment.chest &&
        p.equipment.legs === equipment.legs &&
        p.equipment.feet === equipment.feet &&
        p.equipment.offHand === equipment.offHand
    );
    return preset ? preset.latin : `${worn} ${worn === 1 ? "piece" : "pieces"} worn`;
  }, [equipment, activeWeaponId]);

  return (
    <div className="rh-armory">
      {/* What you wear: armour slots, the living figure in exactly that kit, and the two hands */}
      <section className="rh-wear" aria-label="What you wear">
        <div className="rh-wear-col" aria-label="Armour">
          {ARMOR_SLOTS.map(({ slot, label, emptyIcon }) => {
            const equippedId = equipment[slot];
            const def = equippedId ? ARMOR_BY_ID[equippedId] : null;
            return (
              <button
                key={slot}
                type="button"
                className="rh-wear-slot"
                data-filled={def ? "true" : "false"}
                aria-pressed={inspectedId === equippedId && def !== null}
                title={def ? `${def.name}: +${def.defense} armour. Click to take it off.` : `${label}: nothing worn`}
                onClick={() => {
                  if (def) {
                    setInspectedId(def.id);
                    onEquipArmor(slot, null);
                  }
                }}
              >
                <span className="rh-wear-slot-box">
                  {def ? <ItemIcon itemId={def.id} year={year} fallbackIcon={def.icon} size={58} /> : <Icon name={emptyIcon} size={24} />}
                  {def && <span className="rh-wear-slot-stat">+{def.defense}</span>}
                </span>
                <span className="rh-wear-slot-label">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="rh-wear-stage">
          <WardrobeFigure loadout={wornLoadout} />
          <p className="rh-wear-kit">{wornKitName}</p>
        </div>

        <div className="rh-wear-col" aria-label="Hands">
          {(() => {
            const w = activeWeaponId ? WEAPON_BY_ID[activeWeaponId] : null;
            return (
              <button
                type="button"
                className="rh-wear-slot"
                data-filled={w ? "true" : "false"}
                aria-pressed={inspectedId === activeWeaponId && w !== null}
                title={w ? `${w.name}, in your right hand (bar slot ${activeSlot + 1})` : `Right hand: empty (bar slot ${activeSlot + 1})`}
                onClick={() => {
                  if (w) setInspectedId(w.id);
                }}
              >
                <span className="rh-wear-slot-box">
                  {w ? <ItemIcon itemId={w.id} year={year} fallbackIcon={w.icon} size={58} /> : <Icon name="sword" size={24} />}
                  {w && <span className="rh-wear-slot-stat">{Math.round(w.damage)}</span>}
                </span>
                <span className="rh-wear-slot-label">Weapon</span>
              </button>
            );
          })()}
          {(() => {
            const o = equipment.offHand ? OFFHAND_BY_ID[equipment.offHand] : null;
            return (
              <button
                type="button"
                className="rh-wear-slot"
                data-filled={o ? "true" : "false"}
                aria-pressed={inspectedId === equipment.offHand && o !== null}
                title={o ? `${o.name}, on your left arm. Click to put it down.` : "Left hand: empty"}
                onClick={() => {
                  if (o) {
                    setInspectedId(o.id);
                    onEquipOffHand(null);
                  }
                }}
              >
                <span className="rh-wear-slot-box">
                  {o ? <ItemIcon itemId={o.id} year={year} fallbackIcon={o.icon} size={58} /> : <Icon name="shield" size={24} />}
                  {o && <span className="rh-wear-slot-stat">{o.isNet ? "net" : `${Math.round(o.blockPct * 100)}%`}</span>}
                </span>
                <span className="rh-wear-slot-label">Shield</span>
              </button>
            );
          })()}
          {quickConsumable && quickConsumable.def.consumable && (
            <button
              type="button"
              className="rh-wear-slot"
              data-filled="true"
              title={`${quickConsumable.def.consumable.verb} ${quickConsumable.satchel.name} (+${quickConsumable.def.consumable.hp} health)`}
              onClick={() => onConsumeItem(quickConsumable.satchel.id)}
            >
              <span className="rh-wear-slot-box">
                <ItemIcon itemId={quickConsumable.satchel.id} year={year} fallbackIcon={quickConsumable.satchel.icon} size={46} />
                <span className="rh-wear-slot-stat">+{quickConsumable.def.consumable.hp}</span>
              </span>
              <span className="rh-wear-slot-label">Ration</span>
            </button>
          )}
        </div>

        <dl className="rh-wear-stats">
          <div>
            <dt>Armour</dt>
            <dd>
              {stats.armorPoints}
              <small>/20</small>
            </dd>
          </div>
          <div>
            <dt>Block</dt>
            <dd>
              {Math.round(stats.blockPct * 100)}
              <small>%</small>
            </dd>
          </div>
          <div>
            <dt>Attack</dt>
            <dd>{stats.attackDamage.toFixed(1)}</dd>
          </div>
          <div>
            <dt>Reach</dt>
            <dd>
              {stats.attackReach.toFixed(1)}
              <small>m</small>
            </dd>
          </div>
        </dl>
      </section>

      {/* Unarmed Discovery & Gear Progress Banner */}
      <div className="rh-well rh-armory-discovery">
        <div className="rh-armory-discovery-head">
          <b>
            Gear Found: {ownedGear.size}/{TOTAL_COMBAT_GEAR}
          </b>
          <small>
            Purse: {purse} {coinLabel} · {worldCaches.filter((c) => !c.collected).length} caches left in Rome
          </small>
        </div>
        {ownedGear.size === 0 ? (
          <p className="rh-fine">
            You travel unarmed. Explore Rome to discover weapon racks &amp; armory chests, earn coins from errands to buy from the Armorer, or win gear in the Colosseum.
          </p>
        ) : (
          <p className="rh-fine">
            Find remaining armor &amp; weapons at landmarks across Rome, or spend earned coins in the Armorer tab.
          </p>
        )}
        <div className="rh-toolbar">
          {worldCaches.some((c) => !c.collected) && (
            <button
              type="button"
              className="rh-btn rh-btn--small rh-btn--primary"
              onClick={() => onLocateCache()}
            >
              <Icon name="pin" size={14} />
              <span>Guide to nearest gear cache</span>
            </button>
          )}
          <button
            type="button"
            className="rh-btn rh-btn--small"
            onClick={() => setTab("find")}
          >
            <Icon name="coins" size={14} />
            <span>Armorer &amp; Locations</span>
          </button>
        </div>
      </div>

      {/* 1-Click Historical Roman Class Presets (Only equips pieces you own!) */}
      {ownedGear.size > 0 && (
        <div className="rh-armory-presets">
          <span className="rh-armory-label">Quick Roman Loadouts (Owned Gear)</span>
          <div className="rh-preset-grid">
            {ROMAN_LOADOUT_PRESETS.map((preset) => {
              const { owned, total } = presetOwnedCount(preset, ownedGear);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="rh-btn rh-btn--small"
                  disabled={owned === 0}
                  title={
                    owned === 0
                      ? `${preset.name}: Find or buy pieces first (0/${total} owned)`
                      : `${preset.summary} (${owned}/${total} owned)`
                  }
                  onClick={() => {
                    onApplyPreset(preset);
                    if (ownedGear.has(preset.weapon)) setInspectedId(preset.weapon);
                  }}
                >
                  {preset.name.split(" ")[0]} ({owned}/{total})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Synced 9-Slot Minecraft Hotbar Strip */}
      <div className="rh-armory-hotbar-wrap">
        <span className="rh-armory-label" title="Click a slot, then pick a piece below to put it there">
          Bar · keys 1 to 9
        </span>
        <ul className="rh-mc-hotrow" aria-label="Hotbar slots 1 to 9">
          {Array.from({ length: 9 }, (_, i) => {
            const id = hotbar[i] ?? null;
            const meta = getItemMeta(id);
            return (
              <li key={i}>
                <button
                  type="button"
                  className={meta ? "rh-mc-minislot is-filled" : "rh-mc-minislot is-empty"}
                  aria-pressed={activeSlot === i}
                  title={meta ? `Slot ${i + 1}: ${meta.name}` : `Slot ${i + 1}: empty`}
                  onClick={() => {
                    onSelectSlot(i);
                    if (meta) setInspectedId(meta.id);
                  }}
                >
                  <kbd>{i + 1}</kbd>
                  {meta && (
                    <ItemIcon
                      itemId={meta.id}
                      name={meta.name}
                      year={year}
                      fallbackIcon={meta.icon}
                      size={26}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Armory, Satchel, Armorer Shop & 240-Item Roman Compendium Filter Tabs */}
      <div className="rh-tabs rh-tabs--armory" role="tablist" aria-label="Armory categories">
        {(
          [
            ["all", "Owned"],
            ["weapons", "Arms"],
            ["armor", "Armor"],
            ["shields", "Shields"],
            ["satchel", "Satchel"],
            ["find", "Armorer"],
            ["catalog", "Catalog"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className="rh-tab"
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search & 12-Category Filter Strip when browsing the 240-Item Roman Compendium */}
      {tab === "catalog" && (
        <div className="rh-compendium-bar">
          <div className="rh-compendium-searchrow">
            <label className="rh-search">
              <Icon name="search" size={15} />
              <input
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Search 240 Roman items, Latin names…"
                aria-label="Search Roman item catalog"
              />
            </label>
            <button
              type="button"
              className="rh-btn rh-btn--small"
              aria-pressed={eraOnly}
              onClick={() => setEraOnly((v) => !v)}
              title="Filter strictly to items historically attested in the current year"
            >
              {eraOnly ? `Era (${eraCatalogCount})` : "All Eras"}
            </button>
          </div>
          <div className="rh-compendium-cats" role="group" aria-label="Roman item categories">
            <button
              type="button"
              className="rh-cat-pill"
              aria-pressed={catalogCat === "all"}
              onClick={() => setCatalogCat("all")}
            >
              All ({ROMAN_ITEMS.length})
            </button>
            {ROMAN_ITEM_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className="rh-cat-pill"
                aria-pressed={catalogCat === c.id}
                onClick={() => setCatalogCat(c.id)}
                title={`${c.label} (${c.latin}) — ${c.blurb}`}
              >
                {c.label.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Armory / Compendium 3D Prop Icon Grid */}
      <ul
        className={`rh-inventory rh-armory-grid${tab === "catalog" ? " rh-compendium-grid" : ""}`}
        aria-label={tab === "catalog" ? "Comprehensive Roman item compendium" : "Roman armory and satchel"}
      >
        {gridEntries.map((entry) => {
          const shortName = isGearItemId(entry.id)
            ? GEAR_SHORT_NAME[entry.id]
            : entry.label.replace(/^(Galea|Cassis|Lorica|Ocreae|Scutum|Roman|Imperial|Medieval)\s+/i, "").split(/[\s—(]/)[0];
          return (
            <li key={entry.id}>
              <button
                type="button"
                className={`rh-slot rh-armory-card${entry.equipped ? " is-equipped" : ""}${entry.locked ? " is-locked" : ""}${entry.rarity ? ` is-rarity-${entry.rarity}` : ""}`}
                aria-pressed={inspected?.id === entry.id}
                onClick={() => handleGridClick(entry.id, entry.isCatalogBrowse)}
                title={`${entry.label}${entry.locked ? " — Not found yet (click to locate or buy)" : entry.isCatalogBrowse ? " — Click to inspect" : " — Click to equip"}`}
              >
                <ItemIcon
                  itemId={entry.id}
                  name={entry.label}
                  year={year}
                  fallbackIcon={entry.icon}
                  size={46}
                />
                <span className="rh-slot-name">{shortName}</span>
                {entry.badge && <span className="rh-slot-qty">{entry.badge}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {tab !== "catalog" && tab !== "find" && gridEntries.length === 0 && (
        <p className="rh-muted">
          No {tab === "all" ? "gear" : tab} found yet. Explore Rome&apos;s weapon racks &amp; chests or visit the Armorer tab.
        </p>
      )}
      {tab === "catalog" && gridEntries.length === 0 && (
        <p className="rh-muted">No Roman items match your filter.</p>
      )}

      {/* Selected Gear & Roman Prop Inspector */}
      {inspected && (
        <div className="rh-item rh-armory-detail">
          <div className="rh-armory-detail-top">
            <div className={`rh-inspector-icon${inspected.rarity ? ` is-rarity-${inspected.rarity}` : ""}`}>
              <ItemIcon
                itemId={inspected.id}
                name={inspected.name}
                year={year}
                fallbackIcon={inspected.icon}
                size={68}
                showRarityGlow
              />
            </div>
            <div className="rh-armory-detail-copy">
              <div className="rh-armory-detail-head">
                <b>{inspected.name}</b>
                <small>{inspected.tag}</small>
              </div>
              {inspected.latin && inspected.latin !== inspected.name && (
                <div className="rh-armory-latin">{inspected.latin}</div>
              )}
              {inspected.statsLine && <div className="rh-armory-statline">{inspected.statsLine}</div>}
              {inspected.metaLine && <div className="rh-armory-metaline">{inspected.metaLine}</div>}
            </div>
          </div>
          <p>{inspected.note}</p>
          {isGearItemId(inspected.id) && !ownedGear.has(inspected.id) && (
            <p className="rh-fine">
              <b>Not yet found:</b> {gearFindHintText(inspected.id)}.
            </p>
          )}
          <div className="rh-toolbar">
            {inspected.kind === "weapon" && ownedGear.has(inspected.id as GearItemId) && (
              <button
                type="button"
                className="rh-btn rh-btn--small rh-btn--primary"
                onClick={() => onAssignHotbar(activeSlot, inspected.id)}
              >
                <Icon name="sword" size={14} />
                <span>Equip to Slot {activeSlot + 1}</span>
              </button>
            )}
            {inspected.kind === "offhand" && isOffHandId(inspected.id) && ownedGear.has(inspected.id) && (
              <button
                type="button"
                className="rh-btn rh-btn--small rh-btn--primary"
                onClick={() =>
                  onEquipOffHand(equipment.offHand === inspected.id ? null : (inspected.id as OffHandId))
                }
              >
                <Icon name="shield" size={14} />
                <span>{equipment.offHand === inspected.id ? "Unequip Off-Hand" : "Equip Off-Hand"}</span>
              </button>
            )}
            {inspected.kind === "armor" && isArmorItemId(inspected.id) && ownedGear.has(inspected.id) && (() => {
              const def = ARMOR_BY_ID[inspected.id];
              const isWearing = equipment[def.slot] === def.id;
              return (
                <button
                  type="button"
                  className="rh-btn rh-btn--small rh-btn--primary"
                  onClick={() => onEquipArmor(def.slot, isWearing ? null : def.id)}
                >
                  <Icon name={def.icon} size={14} />
                  <span>{isWearing ? `Remove ${def.slot}` : `Wear on ${def.slot}`}</span>
                </button>
              );
            })()}
            {isGearItemId(inspected.id) && !ownedGear.has(inspected.id) && (() => {
              const gearId = inspected.id;
              const cost = gearPurchaseCost(gearId);
              const loc = gearFindLocation(gearId);
              const canAfford = purse >= cost;
              return (
                <>
                  <button
                    type="button"
                    className="rh-btn rh-btn--small rh-btn--primary"
                    disabled={!canAfford}
                    title={canAfford ? `Buy from Roman Armorer for ${cost} ${coinLabel}` : `Need ${cost} ${coinLabel} (you have ${purse})`}
                    onClick={() => onBuyGear(gearId)}
                  >
                    <Icon name="coins" size={14} />
                    <span>Buy ({cost} {coinLabel})</span>
                  </button>
                  {loc && (
                    <button
                      type="button"
                      className="rh-btn rh-btn--small"
                      onClick={() => onLocateCache(loc.cacheId)}
                    >
                      <Icon name="pin" size={14} />
                      <span>Locate Cache</span>
                    </button>
                  )}
                </>
              );
            })()}
            {inspected.consumable && (satchelById.get(inspected.id)?.qty ?? 0) > 0 && (
              <button
                type="button"
                className="rh-btn rh-btn--small rh-btn--primary"
                onClick={() => onConsumeItem(inspected.id)}
              >
                <Icon name="heart" size={14} />
                <span>
                  {inspected.consumable.verb} (+{inspected.consumable.hp} HP)
                </span>
              </button>
            )}
            {onBuyCatalogItem && inspected.catalogDef && !isGearItemId(inspected.id) && (() => {
              const itemCost = Math.max(1, Math.min(40, Math.round(inspected.catalogDef.valueAs / 4)));
              const canAfford = purse >= itemCost;
              return (
                <button
                  type="button"
                  className="rh-btn rh-btn--small"
                  disabled={!canAfford}
                  title={canAfford ? `Buy for ${itemCost} ${coinLabel}` : `Need ${itemCost} ${coinLabel}`}
                  onClick={() => onBuyCatalogItem(inspected.catalogDef!, itemCost)}
                >
                  <Icon name="coins" size={14} />
                  <span>Buy ({itemCost} {coinLabel})</span>
                </button>
              );
            })()}
            {satchelById.has(inspected.id) && inspected.kind === "satchel" && (
              <button
                type="button"
                className="rh-btn rh-btn--small"
                onClick={() => onAssignHotbar(activeSlot, inspected.id)}
              >
                <span>Slot #{activeSlot + 1}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// COLOSSEUM & ROMAN ARENA BATTLE PANEL
// ============================================================================

const DUEL_OPPONENTS = [
  "murmillo",
  "thraex",
  "retiarius",
  "hoplomachus",
  "legionary",
  "sagittarius",
  "dolabra_breaker",
  "champion",
] as const;

export function ArenaPanel({
  api,
  year,
  viewMode,
  combat,
  ownedGearCount = 0,
  onYear,
  onOpenEquipment,
  onLocateCache,
  onClose,
}: {
  api: HudApi;
  year: number;
  viewMode: ViewMode;
  combat: CombatHudSnapshot | null;
  ownedGearCount?: number;
  onYear: (year: number) => void;
  onOpenEquipment: () => void;
  onLocateCache?: () => void;
  onClose?: () => void;
}) {
  const [selectedOpponent, setSelectedOpponent] = useState<string>("murmillo");
  const ctrl = api.getController();
  const colosseumBounds = resolveArenaBounds(ctrl, "colosseum", year);
  const ludusBounds = resolveArenaBounds(ctrl, "ludus", year);
  const colosseumOpen = Boolean(colosseumBounds?.available);

  const launch = (kind: ArenaMatchKind, jumpToColosseum = true) => {
    onClose?.();
    if (jumpToColosseum && !colosseumOpen && (kind === "waves" || kind === "duel" || kind === "skirmish")) {
      onYear(320);
      window.setTimeout(() => {
        api.startArenaBattle({ kind, opponentArchetype: selectedOpponent, jumpToColosseum: true });
      }, 650);
      return;
    }
    api.startArenaBattle({ kind, opponentArchetype: selectedOpponent, jumpToColosseum });
  };

  return (
    <div className="rh-arena-panel">
      <p className="rh-lede">
        Step onto the sunlit sand of the <b>Flavian Amphitheatre</b>, spar in the <b>Ludus Magnus</b>, or
        fight skirmishes through the streets of Rome.
      </p>

      {ownedGearCount === 0 && (
        <div className="rh-well rh-armory-discovery">
          <b>Fighting Unarmed</b>
          <p className="rh-fine">
            You have not found any armor or weapons yet. Explore racks near the Forum or Ludus Magnus to arm yourself, or step into the sand bare-handed to win gladiator drops!
          </p>
          {onLocateCache && (
            <button
              type="button"
              className="rh-btn rh-btn--small rh-btn--primary"
              onClick={() => {
                onLocateCache();
                onClose?.();
              }}
            >
              <Icon name="pin" size={14} />
              <span>Guide to nearest weapon cache</span>
            </button>
          )}
        </div>
      )}

      {/* Active Match Status Card */}
      {combat?.match?.active && (
        <div className="rh-alert rh-arena-live" role="status">
          <Icon name="crossed_swords" size={18} />
          <div>
            <b>{combat.match.title}</b>
            <div>
              {combat.match.victory
                ? "Victory! All challengers yielded."
                : `${combat.match.enemiesLeft} rival${combat.match.enemiesLeft === 1 ? "" : "s"} standing${combat.match.alliesLeft > 0 ? ` · ${combat.match.alliesLeft} allied` : ""}`}
            </div>
          </div>
          <button
            type="button"
            className="rh-btn rh-btn--small"
            onClick={() => api.leaveArenaBattle()}
          >
            End
          </button>
        </div>
      )}

      {/* Primary Colosseum Modes */}
      <section className="rh-section">
        <h3 className="rh-section-title">Colosseum Games (Munera)</h3>
        {!colosseumOpen && (
          <p className="rh-fine">
            The Colosseum opened in AD 80 (currently {year < 0 ? `${Math.abs(year)} BC` : `AD ${year}`}).
            Entering will jump to AD 320, or fight right here in your era!
          </p>
        )}
        <div className="rh-arena-modes">
          <button
            type="button"
            className="rh-btn rh-btn--wide rh-btn--primary"
            onClick={() => launch("waves", true)}
          >
            <Icon name="colosseum" size={18} />
            <span>Colosseum 5-Wave Games (Munera)</span>
          </button>
          <button
            type="button"
            className="rh-btn rh-btn--wide"
            onClick={() => launch("skirmish", true)}
          >
            <Icon name="crossed_swords" size={18} />
            <span>4v4 Grand Team Battle (Catervarii)</span>
          </button>
          <button
            type="button"
            className="rh-btn rh-btn--wide"
            onClick={() => launch("ludus", Boolean(ludusBounds?.available))}
          >
            <Icon name="shield" size={18} />
            <span>Ludus Magnus Gladiator Training</span>
          </button>
          <button
            type="button"
            className="rh-btn rh-btn--wide"
            onClick={() => launch("street", false)}
          >
            <Icon name="walk" size={18} />
            <span>{viewMode === "walk" ? "Start Street Skirmish Here" : "Drop In & Fight Street Skirmish"}</span>
          </button>
        </div>
      </section>

      {/* 1v1 Gladiator Duel Selector */}
      <section className="rh-section">
        <h3 className="rh-section-title">1v1 Gladiator Duel</h3>
        <div className="rh-pills">
          {DUEL_OPPONENTS.map((id) => {
            const arch = COMBAT_ARCHETYPES[id];
            return (
              <button
                key={id}
                type="button"
                className="rh-btn rh-btn--small"
                aria-pressed={selectedOpponent === id}
                onClick={() => setSelectedOpponent(id)}
                title={`${arch.name} — ${arch.title}`}
              >
                {arch.latinClass}
              </button>
            );
          })}
        </div>
        {(() => {
          const arch = COMBAT_ARCHETYPES[selectedOpponent];
          if (!arch) return null;
          const w = arch.loadout.mainHand ? WEAPON_BY_ID[arch.loadout.mainHand] : null;
          return (
            <div className="rh-well rh-arena-foe">
              <b>{arch.name}</b>
              <small>
                {arch.title} · {arch.maxHp} HP · Wields {w?.name ?? "Fists"}
              </small>
              <button
                type="button"
                className="rh-btn rh-btn--small rh-btn--primary"
                onClick={() => launch("duel", true)}
              >
                <Icon name="sword" size={15} />
                <span>Fight {arch.latinClass} in Colosseum</span>
              </button>
            </div>
          );
        })()}
      </section>

      {/* Arena Record & Controls */}
      {combat && (
        <section className="rh-section">
          <h3 className="rh-section-title">Arena Record & Glory</h3>
          <dl className="rh-stats">
            <div className="rh-stat">
              <dt>Wins</dt>
              <dd>{combat.record.wins}</dd>
            </div>
            <div className="rh-stat">
              <dt>KOs</dt>
              <dd>{combat.record.kos}</dd>
            </div>
            <div className="rh-stat">
              <dt>Best Wave</dt>
              <dd>
                {combat.record.bestWave}/{COLOSSEUM_WAVES.length}
              </dd>
            </div>
            <div className="rh-stat">
              <dt>Glory</dt>
              <dd>{combat.record.glory}</dd>
            </div>
          </dl>
        </section>
      )}

      <section className="rh-section">
        <h3 className="rh-section-title">Combat Controls</h3>
        <ul className="rh-list rh-combat-keys">
          <li>
            <span>Attack / 3-Hit Combo</span>
            <kbd>Click / X</kbd>
          </li>
          <li>
            <span>Jump (Strike falling for 1.5× Crit!)</span>
            <kbd>Space</kbd>
          </li>
          <li>
            <span>Block · Parry · Bow · Pilum · Net</span>
            <kbd>Right-Click / B</kbd>
          </li>
          <li>
            <span>Dodge Roll / Shield Bash</span>
            <kbd>R</kbd>
          </li>
          <li>
            <span>Equip Armor & Weapons</span>
            <kbd>I</kbd>
          </li>
        </ul>
        <button type="button" className="rh-btn rh-btn--small" onClick={onOpenEquipment}>
          <Icon name="helmet" size={15} />
          <span>Open Armor & Weapons (I)</span>
        </button>
      </section>
    </div>
  );
}
