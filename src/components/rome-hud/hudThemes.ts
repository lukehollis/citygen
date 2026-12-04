// The Rome HUD has one look: the dark Roman kit (see rome-hud.css). A black ground, thin ochre lines,
// cream text and a little cinnabar, after the black-ground walls of the Third Style. The only
// generated material is a plaster wall, laid as a whisper under the large panels.
// The three earlier skins (imperium, aedile, domus) are in git history up to commit 55a6511.
import { plaster, renderSurface } from "./proceduralTextures";

export type HudThemeId = "roma";

export interface HudTheme {
  id: HudThemeId;
  label: string;
  genre: string;
  blurb: string;
}

export const HUD_THEMES: HudTheme[] = [
  {
    id: "roma",
    label: "Roma",
    genre: "Dark Roman kit",
    blurb: "A black ground, thin ochre lines, cream text and a little cinnabar.",
  },
];

export const DEFAULT_HUD_THEME: HudThemeId = "roma";

export function isHudThemeId(value: string | null | undefined): value is HudThemeId {
  return value === "roma";
}

export type ThemeTextureVars = Record<string, string>;

let cached: Promise<ThemeTextureVars> | null = null;

/** Kept for callers that warmed the other skins: there is only one look now, so there is nothing to do. */
export function preloadOtherThemes(current: HudThemeId): void {
  void current;
}

/** Generate (once) the kit's plaster; resolves to `--rh-tex-*` custom property values. */
export function loadThemeTextures(id: HudThemeId): Promise<ThemeTextureVars> {
  void id;
  if (!cached) {
    const canvas = renderSurface(
      plaster({ base: "#611f19", shade: "#431411", cracks: 6, seed: 13 }),
      { relief: 1.3, ambient: 0.6 }
    );
    cached = Promise.resolve({ "--rh-tex-panel": `url("${canvas.toDataURL("image/png")}")` });
  }
  return cached;
}
