"use client";

// On-foot Minecraft x Roblox Roman combat HUD overlay:
// - 10 Hearts (HP) + 10 Armor Shields + Stamina & Attack-Recharge bar directly above the 9-slot hotbar
// - Center aiming reticle with Minecraft swing-cooldown bar & bow draw indicator
// - Top-center Colosseum arena round tracker & victory banner
// - 3D-projected overhead fighter health bars and floating damage/parry popups
import React, { useEffect, useRef } from "react";
import {
  computeCombatStats,
  OFFHAND_BY_ID,
  WEAPON_BY_ID,
  type PlayerEquipmentState,
  type WeaponId,
} from "./combatCatalog";
import type { CombatHudSnapshot } from "./combatSystem";
import type { HudApi } from "./hudTypes";
import { Icon } from "./icons";

export interface CombatHudOverlayProps {
  api: HudApi;
  combat: CombatHudSnapshot | null;
  equipment: PlayerEquipmentState;
  activeWeaponId: WeaponId | null;
  activeItemLabel: string | null;
  onLeaveArena: () => void;
  onOpenArena: () => void;
  onOpenEquipment: () => void;
}

export default function CombatHudOverlay({
  api,
  combat,
  equipment,
  activeWeaponId,
  activeItemLabel,
  onLeaveArena,
  onOpenArena,
  onOpenEquipment,
}: CombatHudOverlayProps) {
  const npcRefs = useRef(new Map<string, HTMLDivElement>());
  const popupRefs = useRef(new Map<number, HTMLDivElement>());

  const stats = computeCombatStats(equipment, activeWeaponId);
  const hp = combat?.hp ?? 20;
  const maxHp = combat?.maxHp ?? 20;
  const stamina = combat?.stamina ?? 100;
  const charge = combat?.attackCharge ?? 1;
  const weapon = activeWeaponId ? WEAPON_BY_ID[activeWeaponId] : null;
  const offHand = equipment.offHand ? OFFHAND_BY_ID[equipment.offHand] : null;

  // Position 3D overhead fighter health bars & floating damage popups at 60 FPS with zero React churn!
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const snap = api.getCombatSnapshot();
      if (!snap) return;

      const npcPlates: { x: number; topY: number; bottomY: number; halfW: number }[] = [];
      for (const npc of snap.npcs) {
        const el = npcRefs.current.get(npc.id);
        if (!el) continue;
        const p = api.project(npc.x, npc.y + 2.02, npc.z);
        if (!p || !p.visible) {
          el.style.display = "none";
        } else {
          el.style.display = "";
          el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
          const plateH = el.offsetHeight || 30;
          const plateW = el.offsetWidth || 128;
          npcPlates.push({ x: p.x, topY: p.y - plateH, bottomY: p.y, halfW: plateW * 0.5 + 14 });
        }
      }

      const placedPopups: { x: number; y: number; halfW: number; h: number }[] = [];
      for (const pop of snap.popups) {
        const el = popupRefs.current.get(pop.id);
        if (!el) continue;
        const p = api.project(pop.x, pop.y, pop.z);
        if (!p || !p.visible) {
          el.style.display = "none";
        } else {
          const alpha = Math.max(0, 1 - Math.pow(pop.age / Math.max(0.1, pop.duration), 2));
          el.style.display = "";
          const popH = el.offsetHeight || (pop.tone === "callout" ? 26 : 18);
          const popW = el.offsetWidth || (pop.tone === "callout" ? 190 : 90);
          let sy = p.y;
          // Keep speech callouts and combat popups cleanly above any nearby overhead fighter nameplate/HP bar
          for (const plate of npcPlates) {
            if (Math.abs(p.x - plate.x) <= plate.halfW + popW * 0.35) {
              const clearTop = plate.topY - popH * 0.5 - (pop.tone === "callout" ? 12 : 8);
              if (sy > clearTop) sy = clearTop;
            }
          }
          // Stack simultaneous popups near the same X cleanly upward so none collide with each other
          for (const prev of placedPopups) {
            if (Math.abs(p.x - prev.x) < (prev.halfW + popW * 0.5) * 0.85 && Math.abs(sy - prev.y) < (prev.h + popH) * 0.55 + 4) {
              sy = Math.min(sy, prev.y - (prev.h + popH) * 0.5 - 6);
            }
          }
          sy = Math.max(82, sy);
          placedPopups.push({ x: p.x, y: sy, halfW: popW * 0.5, h: popH });
          el.style.opacity = alpha.toFixed(2);
          el.style.transform = `translate(${p.x.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  const showCrosshair = Boolean(activeWeaponId || combat?.inCombat || combat?.match?.active);

  return (
    <div className="rh-combat-layer" aria-label="Combat interface">
      {/* 3D-Projected Overhead Combatant Health Plates */}
      {combat && combat.npcs.length > 0 && (
        <div className="rh-combat-world">
          {combat.npcs.map((npc) => {
            const pct = Math.max(0, Math.min(100, (npc.hp / Math.max(1, npc.maxHp)) * 100));
            return (
              <div
                key={npc.id}
                ref={(el) => {
                  if (el) npcRefs.current.set(npc.id, el);
                  else npcRefs.current.delete(npc.id);
                }}
                className={`rh-foe-bar is-${npc.team}${npc.defeated ? " is-down" : ""}`}
                style={{ display: "none" }}
              >
                <div className="rh-foe-head">
                  <b>{npc.name}</b>
                  <small>
                    {npc.defeated
                      ? "Yielded"
                      : npc.staggered
                        ? "Staggered!"
                        : npc.snared
                          ? "Snared"
                          : npc.blocking
                            ? "Guarding"
                            : npc.latinClass}
                  </small>
                </div>
                <div className="rh-foe-track" aria-hidden="true">
                  <div className="rh-foe-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}

          {combat.popups.map((pop) => (
            <div
              key={pop.id}
              ref={(el) => {
                if (el) popupRefs.current.set(pop.id, el);
                else popupRefs.current.delete(pop.id);
              }}
              className={`rh-combat-pop is-${pop.tone}`}
              style={{ display: "none" }}
            >
              {pop.text}
            </div>
          ))}
        </div>
      )}

      {/* Top-Center Colosseum / Battle Round HUD & Dramatic Banner */}
      {combat?.match?.active && (
        <div className="rh-arena-hud">
          <div className="rh-arena-hud-bar">
            <Icon name="colosseum" size={17} />
            <div className="rh-arena-hud-copy">
              <b>{combat.match.title}</b>
              <small>
                {combat.match.victory
                  ? "Victory! The crowd applauds."
                  : `${combat.match.enemiesLeft} enemy${combat.match.enemiesLeft === 1 ? "" : " fighters"} remaining${combat.match.alliesLeft > 0 ? ` · ${combat.match.alliesLeft} allied` : ""}`}
              </small>
            </div>
            <button type="button" className="rh-btn rh-btn--small" onClick={onOpenArena}>
              Arena
            </button>
            <button type="button" className="rh-btn rh-btn--small" onClick={onLeaveArena}>
              Leave
            </button>
          </div>
          {combat.match.banner && (
            <div className="rh-arena-banner" role="status" aria-live="polite">
              {combat.match.banner}
            </div>
          )}
        </div>
      )}

      {/* Center Minecraft-Style Crosshair + Attack Cooldown + Bow Draw Ring */}
      {showCrosshair && (
        <div
          className={`rh-crosshair${combat?.blocking ? " is-blocking" : ""}${combat && combat.bowDraw > 0.05 ? " is-drawing" : ""}`}
          aria-hidden="true"
        >
          <span className="rh-cross-h" />
          <span className="rh-cross-v" />
          {charge < 0.99 && (
            <span className="rh-cross-cd">
              <i style={{ width: `${Math.round(charge * 100)}%` }} />
            </span>
          )}
          {combat && combat.bowDraw > 0.05 && (
            <span className="rh-cross-bow">
              <i style={{ width: `${Math.round(combat.bowDraw * 100)}%` }} />
            </span>
          )}
        </div>
      )}

      {/* Bottom-Center Minecraft Vitals Strip (Directly above the 9-slot Hotbar!) */}
      <div className="rh-vitals-wrap">
        {activeItemLabel && (
          <div className="rh-held-label rh-lit">
            {activeItemLabel}
            {weapon?.rangedMode === "bow" && (
              <small> · Hold Right-Click to Shoot</small>
            )}
            {weapon?.rangedMode === "javelin" && (
              <small>
                {combat && combat.pilumCooldown > 0
                  ? ` · Pilum ${combat.pilumCooldown.toFixed(1)}s`
                  : " · Right-Click to Hurl"}
              </small>
            )}
            {!weapon?.rangedMode && offHand?.isNet && (
              <small>
                {combat && combat.netCooldown > 0
                  ? ` · Net ${combat.netCooldown.toFixed(1)}s`
                  : " · Right-Click to Cast Net"}
              </small>
            )}
            {weapon && !weapon.rangedMode && offHand && !offHand.isNet && (
              <small> · Right-Click to Block / Parry</small>
            )}
          </div>
        )}

        <div className="rh-vitals-row">
          {/* Left Side: Minecraft 10 Armor Shields + 10 Health Hearts */}
          <div className="rh-vitals-left">
            <div
              className="rh-pips rh-pips--armor"
              title={`Armor: ${stats.armorPoints} / 20 (${Math.round(stats.armorMitigation * 100)}% damage reduction)`}
              aria-label={`Armor ${stats.armorPoints} of 20`}
            >
              {Array.from({ length: 10 }, (_, i) => {
                const filled = stats.armorPoints - i * 2;
                const icon = filled >= 2 ? "armor_full" : filled >= 1 ? "armor_half" : "shield";
                return (
                  <span
                    key={i}
                    className={filled >= 1 ? "rh-pip is-on" : "rh-pip is-off"}
                  >
                    <Icon name={icon} size={13} />
                  </span>
                );
              })}
            </div>
            <div
              className="rh-pips rh-pips--hearts"
              title={`Health: ${Math.ceil(hp)} / ${maxHp}`}
              aria-label={`Health ${Math.ceil(hp)} of ${maxHp}`}
            >
              {Array.from({ length: 10 }, (_, i) => {
                const filled = hp - i * 2;
                const icon = filled >= 1.5 ? "heart" : filled >= 0.5 ? "heart_half" : "heart_empty";
                return (
                  <span
                    key={i}
                    className={filled >= 0.5 ? "rh-pip is-on" : "rh-pip is-off"}
                  >
                    <Icon name={icon} size={13} />
                  </span>
                );
              })}
            </div>
          </div>

          {/* Right Side: Stamina Bar + Quick Equipment / Arena Pills */}
          <div className="rh-vitals-right">
            <div className="rh-vitals-tags">
              <button
                type="button"
                className="rh-mini-pill"
                onClick={onOpenEquipment}
                title="Open Minecraft-style Armor & Weapons Slots (I)"
              >
                <Icon name="helmet" size={12} />
                <span>Gear</span>
              </button>
              <button
                type="button"
                className="rh-mini-pill"
                onClick={onOpenArena}
                title="Open Colosseum Arena & Battles (K)"
              >
                <Icon name="crossed_swords" size={12} />
                <span>Arena</span>
              </button>
            </div>
            <div className="rh-stamina-bar" title={`Stamina: ${stamina}% (R to Dodge / Shield Bash)`}>
              <div className="rh-stamina-fill" style={{ width: `${Math.max(2, stamina)}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
