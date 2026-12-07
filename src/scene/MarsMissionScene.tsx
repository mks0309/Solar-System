import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  computeMissionArcPoints,
  evaluateMissionPoint,
  getMissionProgressFromTime,
  getMissionStageForProgress,
  MARS_MISSIONS,
  MissionAgency,
} from '../astronomy/marsMission';
import { SimulationRefs } from './types';

interface MarsMissionSceneProps {
  agency: MissionAgency;
  simRefs: React.MutableRefObject<SimulationRefs>;
  cinemaMode: boolean;
}

const ARC_SEGMENTS = 140;

export const MarsMissionScene: React.FC<MarsMissionSceneProps> = ({
  agency,
  simRefs,
  cinemaMode,
}) => {
  const profile = MARS_MISSIONS[agency];
  const craftGroupRef = useRef<THREE.Group>(null);
  const plumeRef = useRef<THREE.Mesh>(null);
  const launchMarkerRef = useRef<THREE.Mesh>(null);
  const arrivalMarkerRef = useRef<THREE.Group>(null);

  const lastScaleMixRef = useRef(-1);
  const lastAgencyRef = useRef<MissionAgency | null>(null);

  // Full planned trajectory line (translucent guide arc) + completed luminous trail
  const { fullLine, fullGeom, fullMat, completedLine, completedGeom, completedMat } = useMemo(() => {
    const fGeom = new THREE.BufferGeometry();
    fGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
    const fMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(profile.accentColor),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fLine = new THREE.Line(fGeom, fMat);
    fLine.frustumCulled = false;

    const cGeom = new THREE.BufferGeometry();
    cGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
    const cMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(profile.secondaryColor),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cLine = new THREE.Line(cGeom, cMat);
    cLine.frustumCulled = false;

    return {
      fullLine: fLine,
      fullGeom: fGeom,
      fullMat: fMat,
      completedLine: cLine,
      completedGeom: cGeom,
      completedMat: cMat,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fullMat.color.set(profile.accentColor);
    completedMat.color.set(profile.secondaryColor);
  }, [profile.accentColor, profile.secondaryColor, fullMat, completedMat]);

  useEffect(() => {
    return () => {
      fullGeom.dispose();
      fullMat.dispose();
      completedGeom.dispose();
      completedMat.dispose();
    };
  }, [fullGeom, fullMat, completedGeom, completedMat]);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpAu = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const arcCacheRef = useRef<Float32Array>(new Float32Array((ARC_SEGMENTS + 1) * 3));

  useFrame((state) => {
    const scaleMix = simRefs.current.scaleMix;
    const progress = getMissionProgressFromTime(profile, simRefs.current.simTimeMs);
    const stage = getMissionStageForProgress(profile, progress);

    // Recompute transfer arc vertices only when agency or scaleMix changes
    if (
      Math.abs(scaleMix - lastScaleMixRef.current) > 0.0005 ||
      lastAgencyRef.current !== agency
    ) {
      lastScaleMixRef.current = scaleMix;
      lastAgencyRef.current = agency;
      const pts = computeMissionArcPoints(profile, scaleMix, ARC_SEGMENTS);
      arcCacheRef.current.set(pts);

      const fAttr = fullGeom.getAttribute('position') as THREE.BufferAttribute;
      (fAttr.array as Float32Array).set(pts);
      fAttr.needsUpdate = true;

      const cAttr = completedGeom.getAttribute('position') as THREE.BufferAttribute;
      (cAttr.array as Float32Array).set(pts);
      cAttr.needsUpdate = true;

      // Place launch & Mars arrival target reticles
      if (launchMarkerRef.current) {
        launchMarkerRef.current.position.set(pts[0], pts[1], pts[2]);
      }
      if (arrivalMarkerRef.current) {
        const lastIdx = ARC_SEGMENTS * 3;
        arrivalMarkerRef.current.position.set(pts[lastIdx], pts[lastIdx + 1], pts[lastIdx + 2]);
      }
    }

    // Reveal completed portion of trajectory up to current spacecraft progress
    const completedCount = Math.max(2, Math.floor(progress * ARC_SEGMENTS) + 1);
    completedGeom.setDrawRange(0, completedCount);

    // Evaluate live spacecraft position & attitude
    const pt = evaluateMissionPoint(profile, progress, scaleMix, tmpPos, tmpAu);
    simRefs.current.missionCraftPosition.copy(pt.position);

    if (craftGroupRef.current) {
      craftGroupRef.current.position.copy(pt.position);

      // Flip retrograde during Mars Capture/MOI or EDL, otherwise point prograde along velocity vector
      const flipRetrograde = stage.burnType === 'capture' || stage.burnType === 'edl';
      const dirSign = flipRetrograde ? -1 : 1;
      lookTarget.copy(pt.position).addScaledVector(pt.tangent, dirSign);
      craftGroupRef.current.lookAt(lookTarget);
    }

    // Animate engine plasma plume during active burns
    if (plumeRef.current) {
      const isBurning =
        stage.burnType === 'tmi' ||
        stage.burnType === 'capture' ||
        stage.burnType === 'edl' ||
        (stage.burnType === 'tcm' && Math.abs(progress - 0.48) < 0.035);

      plumeRef.current.visible = isBurning;
      if (isBurning) {
        const flicker = 0.85 + 0.25 * Math.sin(state.clock.elapsedTime * 38.0);
        const burnScale = stage.burnType === 'tcm' ? 0.6 : 1.15;
        plumeRef.current.scale.set(0.9, burnScale * flicker, 0.9);
      }
    }

    // Subtle pulse on Mars arrival rendezvous reticle
    if (arrivalMarkerRef.current) {
      const pulse = 1.0 + 0.14 * Math.sin(state.clock.elapsedTime * 2.8);
      arrivalMarkerRef.current.scale.setScalar(pulse);
    }
  });

  const isSpaceX = agency === 'spacex';

  return (
    <group>
      {/* Planned & Completed Transfer Trajectory Arcs */}
      <primitive object={fullLine} />
      <primitive object={completedLine} />

      {/* Earth Departure Marker */}
      <mesh ref={launchMarkerRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.62, 32]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Mars Rendezvous Target Reticle */}
      <group ref={arrivalMarkerRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1.05, 48]} />
          <meshBasicMaterial
            color="#f97316"
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {!cinemaMode && (
          <Html position={[0, 1.4, 0]} center zIndexRange={[5, 0]}>
            <div className="px-2 py-0.5 rounded-full bg-orange-950/80 border border-orange-400/50 text-[9px] font-mono-tabular tracking-[0.14em] uppercase text-orange-200 whitespace-nowrap pointer-events-none">
              Mars Intercept
            </div>
          </Html>
        )}
      </group>

      {/* Procedural 3D Spacecraft (oriented along +Z forward by lookAt) */}
      <group ref={craftGroupRef}>
        {isSpaceX ? (
          /* SpaceX Starship: stainless-steel cylinder, ogive nosecone, aero flaps, Raptor plume */
          <group rotation={[Math.PI / 2, 0, 0]} scale={0.55}>
            {/* Stainless steel fuselage */}
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.19, 0.2, 0.95, 24]} />
              <meshStandardMaterial color="#d8e2ec" metalness={0.88} roughness={0.22} />
            </mesh>
            {/* Ogive nosecone */}
            <mesh position={[0, 0.68, 0]}>
              <coneGeometry args={[0.19, 0.44, 24]} />
              <meshStandardMaterial color="#e2eaf2" metalness={0.86} roughness={0.22} />
            </mesh>
            {/* Dark ceramic heatshield belly strip */}
            <mesh position={[0, 0.05, -0.14]}>
              <boxGeometry args={[0.24, 0.96, 0.1]} />
              <meshStandardMaterial color="#1e2430" metalness={0.2} roughness={0.85} />
            </mesh>
            {/* Aft aerodynamic flaps */}
            <mesh position={[0.26, -0.32, 0]}>
              <boxGeometry args={[0.18, 0.34, 0.04]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[-0.26, -0.32, 0]}>
              <boxGeometry args={[0.18, 0.34, 0.04]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Forward canard flaps */}
            <mesh position={[0.2, 0.46, 0]}>
              <boxGeometry args={[0.13, 0.2, 0.035]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[-0.2, 0.46, 0]}>
              <boxGeometry args={[0.13, 0.2, 0.035]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Dynamic Methalox Raptor Engine Plume */}
            <mesh ref={plumeRef} position={[0, -0.82, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.16, 0.85, 16]} />
              <meshBasicMaterial
                color="#7dd3fc"
                transparent
                opacity={0.92}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        ) : (
          /* NASA Deep Space Transport / Orion: white habitat, gold foil module, twin blue solar wings */
          <group rotation={[Math.PI / 2, 0, 0]} scale={0.58}>
            {/* Pressurized Deep Space Habitat */}
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 0.72, 24]} />
              <meshStandardMaterial color="#f1f5f9" metalness={0.25} roughness={0.45} />
            </mesh>
            {/* Orion Crew Capsule */}
            <mesh position={[0, 0.56, 0]}>
              <coneGeometry args={[0.18, 0.28, 24]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.38} />
            </mesh>
            {/* Gold Kapton Propulsion Module */}
            <mesh position={[0, -0.38, 0]}>
              <cylinderGeometry args={[0.18, 0.16, 0.28, 20]} />
              <meshStandardMaterial color="#d99b26" metalness={0.78} roughness={0.32} />
            </mesh>
            {/* Twin Photovoltaic Solar Array Wings */}
            <mesh position={[0.68, -0.05, 0]}>
              <boxGeometry args={[0.92, 0.28, 0.025]} />
              <meshStandardMaterial
                color="#1d4ed8"
                emissive="#1e40af"
                emissiveIntensity={0.45}
                metalness={0.6}
                roughness={0.25}
              />
            </mesh>
            <mesh position={[-0.68, -0.05, 0]}>
              <boxGeometry args={[0.92, 0.28, 0.025]} />
              <meshStandardMaterial
                color="#1d4ed8"
                emissive="#1e40af"
                emissiveIntensity={0.45}
                metalness={0.6}
                roughness={0.25}
              />
            </mesh>
            {/* Dynamic Main Thruster Plume */}
            <mesh ref={plumeRef} position={[0, -0.82, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.14, 0.78, 16]} />
              <meshBasicMaterial
                color="#fde68a"
                transparent
                opacity={0.92}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        )}

        {/* Crisp spacecraft beacon halo so the vehicle stays easy to spot in full-arc view */}
        <mesh>
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshBasicMaterial
            color={profile.secondaryColor}
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {!cinemaMode && (
          <Html position={[0, 0.85, 0]} center zIndexRange={[6, 0]}>
            <div className="px-2 py-0.5 rounded-full bg-slate-950/85 border border-sky-400/50 text-[9px] font-semibold tracking-[0.14em] uppercase text-sky-200 whitespace-nowrap shadow-[0_0_12px_rgba(56,189,248,0.4)] pointer-events-none">
              {isSpaceX ? 'Starship' : 'NASA DST'}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
};
