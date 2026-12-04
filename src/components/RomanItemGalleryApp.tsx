"use client";

// Full-screen interactive catalog & visual showcase of all 240 Roman (icons baked from their 3D meshes)
// inventory items across 12 historical categories, with era filtering, rarity badges, period pricing,
// Latin nomenclature, and prop provenance.
import React, { useMemo, useState } from "react";
import WorldNavPill from "@/components/WorldNavPill";
import { ItemIcon } from "@/components/rome-hud/ItemIcon";
import {
  formatRomanItemPrice,
  ROMAN_ITEM_CATEGORIES,
  ROMAN_ITEMS,
  type RomanItemCategory,
  type RomanItemDef,
  type RomanItemRarity,
} from "@/components/rome-hud/romanItemCatalog";

const ERA_PRESETS = [
  { id: "all", label: "All Eras", year: null as number | null },
  { id: "iron", label: "Iron Age (750 BC)", year: -750 },
  { id: "republic", label: "Republic (100 BC)", year: -100 },
  { id: "empire", label: "High Empire (AD 120)", year: 120 },
  { id: "late", label: "Late Antique (AD 350)", year: 350 },
  { id: "medieval", label: "Medieval (AD 1350)", year: 1350 },
] as const;

const RARITY_COLOR: Record<RomanItemRarity, string> = {
  common: "#b9ab95",
  uncommon: "#8ec490",
  rare: "#7ab2e8",
  imperial: "#f0c259",
};

function fmtYear(y: number): string {
  return y < 0 ? `${Math.abs(y)} BC` : `AD ${y}`;
}

export default function RomanItemGalleryApp() {
  const [category, setCategory] = useState<"all" | RomanItemCategory>("all");
  const [rarity, setRarity] = useState<"all" | RomanItemRarity>("all");
  const [eraId, setEraId] = useState<(typeof ERA_PRESETS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>("gladius_pompeii");

  const activeEra = ERA_PRESETS.find((e) => e.id === eraId) ?? ERA_PRESETS[0];
  const activeEraYear = activeEra.year;
  const priceYear = activeEraYear ?? 120;

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of ROMAN_ITEMS) {
      map[it.category] = (map[it.category] ?? 0) + 1;
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROMAN_ITEMS.filter((it) => {
      if (category !== "all" && it.category !== category) return false;
      if (rarity !== "all" && it.rarity !== rarity) return false;
      if (activeEraYear !== null && (activeEraYear < it.eraFrom || activeEraYear > it.eraTo)) {
        return false;
      }
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.latin.toLowerCase().includes(q) ||
        it.subcategory.toLowerCase().includes(q) ||
        it.note.toLowerCase().includes(q) ||
        it.id.toLowerCase().includes(q)
      );
    });
  }, [category, rarity, activeEraYear, query]);

  const selected: RomanItemDef | null = useMemo(
    () => filtered.find((it) => it.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse at 20% 0%, #2b1612 0%, #170b09 55%, #110806 100%)",
        color: "#f4ebdc",
        fontFamily: 'var(--font-eb-garamond), Georgia, serif',
        padding: "70px 24px 36px",
      }}
    >
      <WorldNavPill currentPath="/items" />

      <div style={{ maxWidth: 1460, margin: "0 auto", display: "grid", gap: 18 }}>
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 16,
            borderBottom: "1px solid rgba(217, 176, 98, 0.28)",
            paddingBottom: 14,
          }}
        >
          <div>
            <div
              style={{
                color: "#d9b062",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
              }}
            >
              Urbs Aeterna · Historical 3D Prop Compendium
            </div>
            <h1
              style={{
                margin: "4px 0 4px",
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              Roman Inventory Compendium ({ROMAN_ITEMS.length} Items)
            </h1>
            <p style={{ margin: 0, color: "#b9ab95", fontSize: 16 }}>
              Every weapon, shield, armor piece, pantry food, amphora, workshop tool, garment, coin,
              scroll, medical phial, ritual relic, and city prop rendered from sculpted 3D geometry.
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items, Latin names, trades…"
              aria-label="Search all 240 Roman items"
              style={{
                width: 260,
                padding: "7px 12px",
                border: "1px solid rgba(217, 176, 98, 0.45)",
                borderRadius: 2,
                background: "rgba(23, 11, 9, 0.85)",
                color: "#f4ebdc",
                fontSize: 15,
              }}
            />
            <span style={{ color: "#d9b062", fontSize: 14, fontWeight: 600 }}>
              Showing {filtered.length} / {ROMAN_ITEMS.length}
            </span>
          </div>
        </header>

        {/* Category & Era Filters */}
        <section style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <button
              type="button"
              onClick={() => setCategory("all")}
              style={{
                padding: "5px 11px",
                border: "1px solid rgba(217, 176, 98, 0.45)",
                borderRadius: 2,
                background: category === "all" ? "#d9b062" : "rgba(244, 235, 220, 0.04)",
                color: category === "all" ? "#1d120b" : "#f4ebdc",
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              All ({ROMAN_ITEMS.length})
            </button>
            {ROMAN_ITEM_CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  title={`${c.latin} — ${c.blurb}`}
                  style={{
                    padding: "5px 10px",
                    border: "1px solid rgba(217, 176, 98, 0.35)",
                    borderRadius: 2,
                    background: active ? "#d9b062" : "rgba(244, 235, 220, 0.04)",
                    color: active ? "#1d120b" : "#f4ebdc",
                    fontWeight: 600,
                    fontSize: 12,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    cursor: "pointer",
                  }}
                >
                  {c.label} ({categoryCounts[c.id] ?? 0})
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            {ERA_PRESETS.map((e) => {
              const active = eraId === e.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setEraId(e.id)}
                  style={{
                    padding: "3px 10px",
                    border: "1px solid rgba(217, 176, 98, 0.3)",
                    borderRadius: 2,
                    background: active ? "rgba(217, 176, 98, 0.22)" : "transparent",
                    color: active ? "#f0c259" : "#b9ab95",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {e.label}
                </button>
              );
            })}
            <span style={{ marginLeft: 8, color: "#8c7a64", fontSize: 13 }}>Rarity:</span>
            {(["all", "common", "uncommon", "rare", "imperial"] as const).map((r) => {
              const active = rarity === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarity(r)}
                  style={{
                    padding: "3px 9px",
                    border: `1px solid ${r === "all" ? "rgba(217,176,98,0.3)" : RARITY_COLOR[r]}`,
                    borderRadius: 2,
                    background: active ? "rgba(244, 235, 220, 0.14)" : "transparent",
                    color: r === "all" ? "#f4ebdc" : RARITY_COLOR[r],
                    fontSize: 12,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    cursor: "pointer",
                  }}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Split: Item Grid + Sticky Inspector */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) 340px",
            gap: 20,
            alignItems: "start",
          }}
        >
          <ul
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
              gap: 8,
              margin: 0,
              padding: 0,
              listStyle: "none",
            }}
          >
            {filtered.map((it) => {
              const isSel = selected?.id === it.id;
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(it.id)}
                    style={{
                      width: "100%",
                      display: "grid",
                      justifyItems: "center",
                      gap: 5,
                      padding: "10px 6px 8px",
                      border: `1px solid ${isSel ? "#f0c259" : it.rarity === "imperial" ? "rgba(240,194,89,0.48)" : it.rarity === "rare" ? "rgba(122,178,232,0.38)" : "rgba(217, 176, 98, 0.2)"}`,
                      borderRadius: 3,
                      background: isSel
                        ? "rgba(217, 176, 98, 0.18)"
                        : "rgba(32, 16, 13, 0.84)",
                      color: "#f4ebdc",
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                    title={`${it.name} (${it.latin})`}
                  >
                    <ItemIcon
                      itemId={it.id}
                      size={74}
                      showRarityGlow={it.rarity === "rare" || it.rarity === "imperial"}
                    />
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        lineHeight: 1.15,
                        maxWidth: "100%",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {it.name}
                    </span>
                    <span
                      style={{
                        fontSize: 10.5,
                        color: RARITY_COLOR[it.rarity],
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      {it.subcategory}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Sticky Inspector */}
          {selected && (
            <aside
              style={{
                position: "sticky",
                top: 76,
                padding: 18,
                border: "1px solid rgba(217, 176, 98, 0.42)",
                borderRadius: 3,
                background: "rgba(27, 13, 11, 0.94)",
                display: "grid",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "grid",
                  placeItems: "center",
                  padding: 18,
                  border: `1px solid ${RARITY_COLOR[selected.rarity]}`,
                  borderRadius: 3,
                  background:
                    "radial-gradient(circle at 50% 45%, rgba(217, 176, 98, 0.16), rgba(18, 9, 7, 0.9))",
                }}
              >
                <ItemIcon itemId={selected.id} size={144} showRarityGlow />
              </div>

              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: RARITY_COLOR[selected.rarity],
                  }}
                >
                  {selected.rarity} · {selected.subcategory}
                </div>
                <h2 style={{ margin: "3px 0 2px", fontSize: 22, fontWeight: 700 }}>
                  {selected.name}
                </h2>
                <div style={{ color: "#b9ab95", fontStyle: "italic", fontSize: 15 }}>
                  {selected.latin}
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.45, color: "#efe4d0" }}>
                {selected.note}
              </p>

              <dl
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "8px 12px",
                  margin: 0,
                  paddingTop: 10,
                  borderTop: "1px solid rgba(217, 176, 98, 0.2)",
                  fontSize: 14,
                }}
              >
                <div>
                  <dt style={{ color: "#b9ab95", fontSize: 11, textTransform: "uppercase" }}>Era Span</dt>
                  <dd style={{ margin: 0, color: "#f4ebdc", fontWeight: 600 }}>
                    {fmtYear(selected.eraFrom)} – {fmtYear(selected.eraTo)}
                  </dd>
                </div>
                <div>
                  <dt style={{ color: "#b9ab95", fontSize: 11, textTransform: "uppercase" }}>Market Value</dt>
                  <dd style={{ margin: 0, color: "#f0c259", fontWeight: 600 }}>
                    {formatRomanItemPrice(selected.valueAs, priceYear)}
                  </dd>
                </div>
                <div>
                  <dt style={{ color: "#b9ab95", fontSize: 11, textTransform: "uppercase" }}>Weight</dt>
                  <dd style={{ margin: 0, color: "#f4ebdc" }}>{selected.weightKg} kg</dd>
                </div>
                <div>
                  <dt style={{ color: "#b9ab95", fontSize: 11, textTransform: "uppercase" }}>Stack Size</dt>
                  <dd style={{ margin: 0, color: "#f4ebdc" }}>
                    {selected.stackable ? `Up to ${selected.maxStack}` : "Unique (1)"}
                  </dd>
                </div>
                <div>
                  <dt style={{ color: "#b9ab95", fontSize: 11, textTransform: "uppercase" }}>3D Prop Source</dt>
                  <dd style={{ margin: 0, color: "#d9b062", fontFamily: "monospace", fontSize: 12 }}>
                    {selected.propSource}
                  </dd>
                </div>
                <div>
                  <dt style={{ color: "#b9ab95", fontSize: 11, textTransform: "uppercase" }}>Item ID</dt>
                  <dd style={{ margin: 0, color: "#b9ab95", fontFamily: "monospace", fontSize: 12 }}>
                    {selected.id}
                  </dd>
                </div>
              </dl>

              {selected.consumable && (
                <div
                  style={{
                    padding: "8px 10px",
                    border: "1px solid rgba(142, 196, 144, 0.45)",
                    borderRadius: 2,
                    background: "rgba(142, 196, 144, 0.1)",
                    color: "#a7dba8",
                    fontSize: 14,
                  }}
                >
                  Consumable: <b>{selected.consumable.verb}</b> to restore{" "}
                  <b>+{selected.consumable.hp} HP</b>
                  {selected.consumable.stamina ? ` & +${selected.consumable.stamina} Stamina` : ""}
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
