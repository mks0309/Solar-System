import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getBodyScenePosition, getBodySceneRadius } from '../astronomy/ephemeris';
import { BodyId, CelestialBodySpec, MoonSpec, PLANETS, PlanetId } from '../astronomy/planetsData';
import { atmosphereFragmentShader, atmosphereVertexShader } from '../shaders/atmosphereShader';
import { earthFragmentShader, earthVertexShader } from '../shaders/earthSurfaceShader';
import { ringFragmentShader, ringVertexShader } from '../shaders/ringShader';
import { createMoonTexture, createPlanetTextures } from '../textures/planetTextures';
import { SimulationRefs } from './types';

interface MoonMeshProps {
  moon: MoonSpec;
  parentRadiusRef: React.MutableRefObject<number>;
  simRefs: React.MutableRefObject<SimulationRefs>;
  showOrbitRing: boolean;
  index: number;
}

const MoonMesh: React.FC<MoonMeshProps> = ({
  moon,
  parentRadiusRef,
  simRefs,
  showOrbitRing,
  index,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const orbitRingRef = useRef<THREE.LineLoop>(null);

  const texture = useMemo(
    () => createMoonTexture(1400 + index * 97, moon.color, moon.secondaryColor),
    [index, moon.color, moon.secondaryColor]
  );

  const orbitGeometry = useMemo(() => {
    const segs = 72;
    const pts = new Float32Array(segs * 3);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts[i * 3] = Math.cos(a);
      pts[i * 3 + 1] = 0;
      pts[i * 3 + 2] = Math.sin(a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return g;
  }, []);

  const orbitMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#94a3b8',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      texture.dispose();
      orbitGeometry.dispose();
      orbitMaterial.dispose();
    };
  }, [texture, orbitGeometry, orbitMaterial]);

  const incRad = (moon.inclinationDeg * Math.PI) / 180;

  useFrame(() => {
    const parentR = parentRadiusRef.current;
    const orbitR = parentR * moon.orbitDistanceRatio;
    const moonR = Math.max(parentR * moon.radiusRatio, 0.09);

    const daysSinceEpoch = simRefs.current.simTimeMs / 86400000;
    const angle = moon.initialPhaseRad + (daysSinceEpoch / moon.orbitalPeriodDays) * Math.PI * 2;

    if (meshRef.current) {
      meshRef.current.position.set(Math.cos(angle) * orbitR, 0, -Math.sin(angle) * orbitR);
      meshRef.current.scale.setScalar(moonR);
      meshRef.current.rotation.y = angle;
    }

    if (orbitRingRef.current) {
      orbitRingRef.current.scale.setScalar(orbitR);
    }
  });

  return (
    <group ref={groupRef} rotation={[incRad, 0, 0]}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 24, 24]} />
        <meshStandardMaterial map={texture} roughness={0.92} metalness={0.04} />
      </mesh>
      {showOrbitRing && (
        <lineLoop ref={orbitRingRef} geometry={orbitGeometry} material={orbitMaterial} />
      )}
    </group>
  );
};

interface PlanetNodeProps {
  spec: CelestialBodySpec;
  simRefs: React.MutableRefObject<SimulationRefs>;
  selectedBody: BodyId;
  showLabels: boolean;
  cinemaMode: boolean;
  onSelect: (id: BodyId) => void;
}

const PlanetNode: React.FC<PlanetNodeProps> = ({
  spec,
  simRefs,
  selectedBody,
  showLabels,
  cinemaMode,
  onSelect,
}) => {
  const planetId = spec.id as PlanetId;
  const rootRef = useRef<THREE.Group>(null);
  const bodyScaleRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const labelWrapRef = useRef<HTMLDivElement>(null);
  const radiusRef = useRef<number>(spec.cinematicRadius);
  const { camera } = useThree();

  const textures = useMemo(() => createPlanetTextures(planetId), [planetId]);

  const earthMaterial = useMemo(() => {
    if (planetId !== 'earth' || !textures.nightMap) return null;
    return new THREE.ShaderMaterial({
      vertexShader: earthVertexShader,
      fragmentShader: earthFragmentShader,
      uniforms: {
        uDayMap: { value: textures.map },
        uNightMap: { value: textures.nightMap },
        uRoughnessMap: { value: textures.roughnessMap },
        uBumpMap: { value: textures.bumpMap },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      },
    });
  }, [planetId, textures]);

  const atmosphereMaterial = useMemo(() => {
    if (!spec.atmosphereColor) return null;
    return new THREE.ShaderMaterial({
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      uniforms: {
        uColor: { value: new THREE.Color(spec.atmosphereColor) },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        uIntensity: { value: spec.atmosphereIntensity ?? 0.5 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
  }, [spec.atmosphereColor, spec.atmosphereIntensity]);

  const ringMaterial = useMemo(() => {
    if (!spec.hasRings) return null;
    return new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      uniforms: {
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        uPlanetPos: { value: new THREE.Vector3(0, 0, 0) },
        uPlanetRadius: { value: spec.cinematicRadius },
        uInnerRadius: { value: spec.ringInnerRatio ?? 1.3 },
        uOuterRadius: { value: spec.ringOuterRatio ?? 2.3 },
        uTint: { value: new THREE.Color(spec.ringTint ?? '#e5d4b0') },
        uIsSaturn: { value: planetId === 'saturn' ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, [planetId, spec.cinematicRadius, spec.hasRings, spec.ringInnerRatio, spec.ringOuterRatio, spec.ringTint]);

  useEffect(() => {
    return () => {
      textures.dispose();
      earthMaterial?.dispose();
      atmosphereMaterial?.dispose();
      ringMaterial?.dispose();
    };
  }, [textures, earthMaterial, atmosphereMaterial, ringMaterial]);

  const tiltRad = (spec.axialTiltDeg * Math.PI) / 180;
  const isSelected = selectedBody === planetId;
  const tmpPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const date = new Date(simRefs.current.simTimeMs);
    const scaleMix = simRefs.current.scaleMix;
    const pos = getBodyScenePosition(planetId, date, scaleMix, tmpPos);
    const radius = getBodySceneRadius(planetId, scaleMix);
    radiusRef.current = radius;

    simRefs.current.planetPositions[planetId].copy(pos);

    if (rootRef.current) {
      rootRef.current.position.copy(pos);
    }
    if (bodyScaleRef.current) {
      bodyScaleRef.current.scale.setScalar(radius);
    }

    if (spinRef.current) {
      const sign = spec.rotationPeriodHours < 0 ? -1 : 1;
      const hours = Math.abs(spec.rotationPeriodHours);
      const baseSpinRate = Math.min(0.45, Math.max(0.035, 3.6 / Math.sqrt(hours)));
      spinRef.current.rotation.y += delta * baseSpinRate * sign;
    }

    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += delta * 0.24;
    }

    if (ringMaterial) {
      ringMaterial.uniforms.uPlanetPos.value.copy(pos);
      ringMaterial.uniforms.uPlanetRadius.value = radius;
    }

    if (labelWrapRef.current) {
      const camDist = camera.position.distanceTo(pos);
      const minDist = radius * 4.5;
      const opacity = isSelected && camDist < minDist * 1.4
        ? 0.0
        : THREE.MathUtils.clamp((camDist - minDist * 0.7) / (minDist * 1.1), 0, 1);
      labelWrapRef.current.style.opacity = String(opacity.toFixed(2));
      labelWrapRef.current.style.pointerEvents = opacity > 0.25 ? 'auto' : 'none';
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={bodyScaleRef} rotation={[0, 0, tiltRad]}>
        <mesh
          ref={spinRef}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(planetId);
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[1, 64, 64]} />
          {planetId === 'earth' && earthMaterial ? (
            <primitive object={earthMaterial} attach="material" />
          ) : (
            <meshStandardMaterial
              map={textures.map}
              bumpMap={textures.bumpMap}
              bumpScale={planetId === 'mercury' || planetId === 'mars' ? 0.035 : 0.014}
              roughnessMap={textures.roughnessMap}
              roughness={0.92}
              metalness={0.04}
            />
          )}
        </mesh>

        {planetId === 'earth' && textures.cloudsMap && (
          <mesh ref={cloudsRef} scale={1.016}>
            <sphereGeometry args={[1, 56, 56]} />
            <meshStandardMaterial
              map={textures.cloudsMap}
              transparent
              opacity={0.86}
              depthWrite={false}
              roughness={0.9}
              metalness={0.0}
            />
          </mesh>
        )}

        {atmosphereMaterial && (
          <mesh material={atmosphereMaterial} scale={planetId === 'earth' ? 1.075 : 1.055}>
            <sphereGeometry args={[1, 48, 48]} />
          </mesh>
        )}

        {spec.hasRings && ringMaterial && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} material={ringMaterial}>
            <ringGeometry args={[spec.ringInnerRatio ?? 1.3, spec.ringOuterRatio ?? 2.4, 128, 1]} />
          </mesh>
        )}
      </group>

      {spec.moons.map((moon, idx) => (
        <MoonMesh
          key={moon.id}
          moon={moon}
          parentRadiusRef={radiusRef}
          simRefs={simRefs}
          showOrbitRing={isSelected}
          index={idx}
        />
      ))}

      {showLabels && !cinemaMode && !isSelected && (
        <Html
          position={[0, (spec.hasRings ? spec.cinematicRadius * 1.45 : spec.cinematicRadius * 1.55) + 0.55, 0]}
          center
          zIndexRange={[5, 0]}
        >
          <div ref={labelWrapRef} className="transition-opacity duration-200">
            <button
              type="button"
              onClick={() => onSelect(planetId)}
              className={`group flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] tracking-[0.16em] uppercase font-medium border whitespace-nowrap cursor-pointer transition-all duration-200 ${
                isSelected
                  ? 'bg-sky-400/20 border-sky-300/60 text-white shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                  : 'bg-slate-950/65 border-white/12 text-slate-200/85 hover:text-white hover:border-white/35 hover:bg-slate-900/80'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: spec.accentColor }}
              />
              {spec.name}
            </button>
          </div>
        </Html>
      )}
    </group>
  );
};

interface PlanetSystemProps {
  simRefs: React.MutableRefObject<SimulationRefs>;
  selectedBody: BodyId;
  showLabels: boolean;
  cinemaMode: boolean;
  onSelect: (id: BodyId) => void;
}

export const PlanetSystem: React.FC<PlanetSystemProps> = ({
  simRefs,
  selectedBody,
  showLabels,
  cinemaMode,
  onSelect,
}) => {
  return (
    <group>
      {PLANETS.map((planet) => (
        <PlanetNode
          key={planet.id}
          spec={planet}
          simRefs={simRefs}
          selectedBody={selectedBody}
          showLabels={showLabels}
          cinemaMode={cinemaMode}
          onSelect={onSelect}
        />
      ))}
    </group>
  );
};
