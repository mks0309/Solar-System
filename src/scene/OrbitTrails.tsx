import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeOrbitTrailPoints } from '../astronomy/ephemeris';
import { BodyId, PLANETS, PlanetId } from '../astronomy/planetsData';
import { orbitTrailFragmentShader, orbitTrailVertexShader } from '../shaders/spaceShaders';
import { SimulationRefs } from './types';

interface OrbitTrailsProps {
  simRefs: React.MutableRefObject<SimulationRefs>;
  selectedBody: BodyId;
  visible: boolean;
}

const SEGMENTS = 160;

interface OrbitItem {
  id: PlanetId;
  line: THREE.Line;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  lastUpdateMs: number;
  lastScaleMix: number;
  periodMs: number;
}

export const OrbitTrails: React.FC<OrbitTrailsProps> = ({
  simRefs,
  selectedBody,
  visible,
}) => {
  const itemsRef = useRef<OrbitItem[]>([]);

  const items = useMemo<OrbitItem[]>(() => {
    const progress = new Float32Array(SEGMENTS + 1);
    for (let i = 0; i <= SEGMENTS; i++) {
      progress[i] = i / SEGMENTS;
    }

    const initDate = new Date(simRefs.current.simTimeMs);

    return PLANETS.map((planet) => {
      const id = planet.id as PlanetId;
      const positions = computeOrbitTrailPoints(id, initDate, simRefs.current.scaleMix, SEGMENTS);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));

      const material = new THREE.ShaderMaterial({
        vertexShader: orbitTrailVertexShader,
        fragmentShader: orbitTrailFragmentShader,
        uniforms: {
          uColor: { value: new THREE.Color(planet.accentColor) },
          uOpacity: { value: 0.48 },
          uHighlight: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const line = new THREE.Line(geometry, material);
      line.frustumCulled = false;

      return {
        id,
        line,
        geometry,
        material,
        lastUpdateMs: initDate.getTime(),
        lastScaleMix: simRefs.current.scaleMix,
        periodMs: planet.orbitalPeriodDays * 86400 * 1000,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  itemsRef.current = items;

  useEffect(() => {
    return () => {
      items.forEach((item) => {
        item.geometry.dispose();
        item.material.dispose();
      });
    };
  }, [items]);

  useFrame((_, delta) => {
    if (!visible) return;
    const nowMs = simRefs.current.simTimeMs;
    const mix = simRefs.current.scaleMix;
    const lerpRate = Math.min(1, delta * 6);

    for (const item of itemsRef.current) {
      const targetHighlight = selectedBody === item.id ? 1 : 0;
      const curHighlight = item.material.uniforms.uHighlight.value as number;
      item.material.uniforms.uHighlight.value =
        curHighlight + (targetHighlight - curHighlight) * lerpRate;

      const scaleChanged = Math.abs(mix - item.lastScaleMix) > 0.0008;
      const orbitDelta = Math.abs(nowMs - item.lastUpdateMs) / item.periodMs;

      if (scaleChanged || orbitDelta > 0.0035) {
        item.lastScaleMix = mix;
        item.lastUpdateMs = nowMs;
        const nextPts = computeOrbitTrailPoints(item.id, new Date(nowMs), mix, SEGMENTS);
        const attr = item.geometry.getAttribute('position') as THREE.BufferAttribute;
        (attr.array as Float32Array).set(nextPts);
        attr.needsUpdate = true;
      }
    }
  });

  if (!visible) return null;

  return (
    <group>
      {items.map((item) => (
        <primitive key={item.id} object={item.line} />
      ))}
    </group>
  );
};
