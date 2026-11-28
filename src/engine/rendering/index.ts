import * as THREE from "three";
import {
  createSkyAndLighting,
  type AtmosphereState,
  type SkyAndLightingRig,
} from "../../scene/skyAndLighting";
import {
  createVolumetricLight,
  type VolumetricLightSystem,
} from "../../scene/volumetricLight";
import {
  createTinyGladePostPipeline,
  type TinyGladePostPipeline,
  type VolumetricPostParams,
} from "../../scene/postprocessing";
import { getCultureTheme, type CultureId } from "../types/cultureTheme";

export {
  createSkyAndLighting,
  createVolumetricLight,
  createTinyGladePostPipeline,
  type AtmosphereState,
  type SkyAndLightingRig,
  type VolumetricLightSystem,
  type TinyGladePostPipeline,
  type VolumetricPostParams,
};

const scratchHazeColor = new THREE.Color();

/**
 * Gently adapts a live `SkyAndLightingRig` toward the regional atmospheric haze
 * of a `CultureId` (e.g. Tura golden dust at Giza, cerulean Aegean horizon at Athens,
 * misty Baltic slate at Lübeck) while preserving Tiny Glade's warm filmic highlights.
 */
export function applyCultureAtmosphereTint(
  rig: SkyAndLightingRig,
  cultureId: CultureId,
  blendStrength = 0.24
): void {
  const theme = getCultureTheme(cultureId);
  const clamped = THREE.MathUtils.clamp(blendStrength, 0, 0.65);
  scratchHazeColor.set(theme.atmosphere.hazeTintHex);

  rig.state.skyHorizonColor.lerp(scratchHazeColor, clamped);
  rig.state.fogColor.lerp(scratchHazeColor, clamped * 1.15);

  const uSkyHorizon = rig.skyMaterial.uniforms.uSkyHorizon;
  if (uSkyHorizon && uSkyHorizon.value instanceof THREE.Color) {
    uSkyHorizon.value.copy(rig.state.skyHorizonColor);
  }
  const uCloudHorizon = rig.cloudMaterial.uniforms.uSkyHorizon;
  if (uCloudHorizon && uCloudHorizon.value instanceof THREE.Color) {
    uCloudHorizon.value.copy(rig.state.skyHorizonColor);
  }
}
