import React from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { MARS_MISSIONS, MissionAgency } from '../astronomy/marsMission';
import { BodyId } from '../astronomy/planetsData';
import { CameraRig } from './CameraRig';
import { CosmicBackdrop } from './CosmicBackdrop';
import { MarsMissionScene } from './MarsMissionScene';
import { OrbitTrails } from './OrbitTrails';
import { PlanetSystem } from './PlanetSystem';
import { Sun } from './Sun';
import { SceneSettings, SimulationRefs } from './types';

interface SimulationClockProps {
  simRefs: React.MutableRefObject<SimulationRefs>;
  isPlaying: boolean;
  speedMultiplier: number;
  scaleMode: 'cinematic' | 'logarithmic';
  missionActive: boolean;
  missionAgency: MissionAgency;
}

const SimulationClock: React.FC<SimulationClockProps> = ({
  simRefs,
  isPlaying,
  speedMultiplier,
  scaleMode,
  missionActive,
  missionAgency,
}) => {
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    if (isPlaying) {
      let nextMs = simRefs.current.simTimeMs + delta * 1000 * speedMultiplier;
      if (missionActive) {
        const profile = MARS_MISSIONS[missionAgency];
        const startMs = Date.parse(profile.launchIso);
        const endMs = Date.parse(profile.arrivalIso);
        nextMs = Math.max(startMs, Math.min(endMs, nextMs));
      }
      simRefs.current.simTimeMs = nextMs;
    }

    const targetMix = scaleMode === 'logarithmic' ? 1 : 0;
    const curMix = simRefs.current.scaleMix;
    if (Math.abs(targetMix - curMix) > 0.0002) {
      simRefs.current.scaleMix = curMix + (targetMix - curMix) * Math.min(1, delta * 4.5);
    } else {
      simRefs.current.scaleMix = targetMix;
    }
  });

  return null;
};

interface SolarSystemSceneProps {
  settings: SceneSettings;
  simRefs: React.MutableRefObject<SimulationRefs>;
  onSelectBody: (id: BodyId) => void;
}

export const SolarSystemScene: React.FC<SolarSystemSceneProps> = ({
  settings,
  simRefs,
  onSelectBody,
}) => {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [42, 46, 86], fov: 42, near: 0.1, far: 1200 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      className="w-full h-full block"
    >
      <color attach="background" args={['#020308']} />

      <ambientLight intensity={0.14} color="#8ba8d9" />
      <hemisphereLight args={['#a9c4ff', '#101524', 0.08]} />

      <SimulationClock
        simRefs={simRefs}
        isPlaying={settings.isPlaying}
        speedMultiplier={settings.speedMultiplier}
        scaleMode={settings.scaleMode}
        missionActive={settings.missionActive}
        missionAgency={settings.missionAgency}
      />

      <CosmicBackdrop simRefs={simRefs} showGrid={settings.showGrid} />

      <Sun
        simRefs={simRefs}
        selectedBody={settings.selectedBody}
        showLabels={settings.showLabels}
        cinemaMode={settings.cinemaMode}
        onSelect={onSelectBody}
      />

      <OrbitTrails
        simRefs={simRefs}
        selectedBody={settings.selectedBody}
        visible={settings.showOrbits}
      />

      <PlanetSystem
        simRefs={simRefs}
        selectedBody={settings.selectedBody}
        showLabels={settings.showLabels}
        cinemaMode={settings.cinemaMode}
        onSelect={onSelectBody}
      />

      {settings.missionActive && (
        <MarsMissionScene
          agency={settings.missionAgency}
          simRefs={simRefs}
          cinemaMode={settings.cinemaMode}
        />
      )}

      <CameraRig
        simRefs={simRefs}
        selectedBody={settings.selectedBody}
        cameraPreset={settings.cameraPreset}
        cameraTrigger={settings.cameraTrigger}
        missionActive={settings.missionActive}
        missionCameraMode={settings.missionCameraMode}
        missionCameraTrigger={settings.missionCameraTrigger}
      />

      {/* Selective HDR Bloom: only solar photosphere & corona (>0.95 luminance) bloom cleanly */}
      <EffectComposer multisampling={4}>
        <Bloom
          luminanceThreshold={0.95}
          luminanceSmoothing={0.32}
          intensity={1.04}
          mipmapBlur
          radius={0.74}
        />
      </EffectComposer>
    </Canvas>
  );
};
