import * as THREE from 'three';
import { BodyId, PlanetId } from '../astronomy/planetsData';

export type CameraPreset = 'overview' | 'topdown' | 'inner' | 'cinematic';
export type ScaleMode = 'cinematic' | 'logarithmic';

export interface SceneSettings {
  selectedBody: BodyId;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  scaleMode: ScaleMode;
  showOrbits: boolean;
  showLabels: boolean;
  showGrid: boolean;
  cinemaMode: boolean;
  isPlaying: boolean;
  speedMultiplier: number; // simulated seconds per real second (signed for reverse)
}

export interface SimulationRefs {
  simTimeMs: number;
  scaleMix: number; // smoothly interpolated 0 (cinematic) -> 1 (logarithmic)
  planetPositions: Record<PlanetId, THREE.Vector3>;
}
