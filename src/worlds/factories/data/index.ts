import animalsRaw from "../../../../public/worlds/factories/animals.json";
import assetsRaw from "../../../../public/worlds/factories/assets.json";
import boundsRaw from "../../../../public/worlds/factories/bounds.json";
import galleryRenderRaw from "../../../../public/worlds/factories/gallery-render.json";
import historyEvidenceRaw from "../../../../public/worlds/factories/history-evidence.json";
import libraryRaw from "../../../../public/worlds/factories/library.json";
import rankingRaw from "../../../../public/worlds/factories/ranking.json";
import supplyCatalogRaw from "../../../../public/worlds/factories/supply_catalog.json";
import supplyDiscoveriesRaw from "../../../../public/worlds/factories/supply_discoveries.json";
import supplyTestStatesRaw from "../../../../public/worlds/factories/supply_test_states.json";
import thumbnailRenderRaw from "../../../../public/worlds/factories/thumbnail-render.json";
import type { Discovery } from "../engine/discoveries";
import type { HistoricalProfile } from "../engine/history";
import type { GameState, Scenario } from "../engine/types";

export interface MeasuredBound {
  min: [number, number, number];
  max: [number, number, number];
  triangles: number;
}

export interface AssetManifestEntry {
  file: string;
  triangles: number;
  bytes: number;
  materialTreatment: string;
  palette: string;
}

export interface AssetsManifest {
  style: string;
  assets: Record<string, AssetManifestEntry>;
}

export interface AnimalManifestEntry {
  source: string;
  triangles: number;
  clips: string[];
  missing: string[];
}

export interface LibraryManifestEntry {
  source: string;
  triangles: number;
  file: string;
}

export interface GalleryRenderRecord {
  id: string;
  file: string;
  sha256: string;
  source: string;
  resolution: [number, number];
}

export interface GalleryRenderManifest {
  date: string;
  records: GalleryRenderRecord[];
}

export interface RankingCandidate {
  article: string;
  views: number;
  months: number;
  url: string;
}

export interface RankingManifest {
  metric: string;
  candidates: RankingCandidate[];
}

export interface HistoryEvidenceManifest {
  reviewed: string;
  scope: string;
  profiles: Record<string, HistoricalProfile>;
}

export const boundsData = boundsRaw as unknown as Record<string, MeasuredBound>;
export const assetsData = assetsRaw as unknown as AssetsManifest;
export const animalsData = animalsRaw as unknown as Record<string, AnimalManifestEntry>;
export const libraryData = libraryRaw as unknown as Record<string, LibraryManifestEntry>;
export const galleryRenderData = galleryRenderRaw as unknown as GalleryRenderManifest;
export const rankingData = rankingRaw as unknown as RankingManifest;
export const historyEvidenceData = historyEvidenceRaw as unknown as HistoryEvidenceManifest;
export const supplyCatalogData = supplyCatalogRaw as unknown as Scenario[];
export const supplyDiscoveriesData = supplyDiscoveriesRaw as unknown as Discovery[];
export const supplyTestStatesData = supplyTestStatesRaw as unknown as Record<string, GameState>;
export const thumbnailRenderData = thumbnailRenderRaw as unknown as Record<string, unknown>;
