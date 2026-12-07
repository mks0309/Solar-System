import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mapDistanceScene } from '../astronomy/ephemeris';
import {
  milkyWayFragmentShader,
  milkyWayVertexShader,
  starfieldFragmentShader,
  starfieldVertexShader,
} from '../shaders/spaceShaders';
import { SimulationRefs } from './types';

interface CosmicBackdropProps {
  simRefs: React.MutableRefObject<SimulationRefs>;
  showGrid: boolean;
}

const ASTEROID_COUNT = 3500;
const STAR_COUNT = 5200;

// Deterministic PRNG so starfield and asteroid belt are crisp and repeatable
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CosmicBackdrop: React.FC<CosmicBackdropProps> = ({ simRefs, showGrid }) => {
  const { gl } = useThree();
  const asteroidRef = useRef<THREE.InstancedMesh>(null);
  const beltGroupRef = useRef<THREE.Group>(null);

  // 1. Procedural Milky Way Sky Dome
  const milkyWayMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: milkyWayVertexShader,
        fragmentShader: milkyWayFragmentShader,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  // 2. Multi-layered Starfield with blackbody stellar temperatures
  const { starGeometry, starMaterial } = useMemo(() => {
    const rand = mulberry32(2026);
    const positions = new Float32Array(STAR_COUNT * 3);
    const colors = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);

    // Realistic stellar color temperatures (O/B blue-white, A white, F/G pale gold, K/M warm red-orange)
    const palette = [
      new THREE.Color('#9ec5ff'), // Blue-white
      new THREE.Color('#cadcff'), // Cool white
      new THREE.Color('#f8faff'), // Pure white
      new THREE.Color('#fff1d6'), // Warm white / G-type
      new THREE.Color('#ffd8a3'), // Pale gold / K-type
      new THREE.Color('#ffb58a'), // Soft red-orange / M-type
    ];

    for (let i = 0; i < STAR_COUNT; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const r = 340 + rand() * 140;
      const rad = Math.sqrt(1 - u * u);

      positions[i * 3] = r * rad * Math.cos(theta);
      positions[i * 3 + 1] = r * u;
      positions[i * 3 + 2] = r * rad * Math.sin(theta);

      const pIdx = Math.floor(Math.pow(rand(), 0.85) * palette.length);
      const col = palette[Math.min(pIdx, palette.length - 1)];
      const brightness = 0.55 + Math.pow(rand(), 1.8) * 0.65;
      colors[i * 3] = col.r * brightness;
      colors[i * 3 + 1] = col.g * brightness;
      colors[i * 3 + 2] = col.b * brightness;

      sizes[i] = 0.85 + Math.pow(rand(), 3.2) * 3.1;
      phases[i] = rand() * 10.0;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: starfieldVertexShader,
      fragmentShader: starfieldFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { starGeometry: geom, starMaterial: mat };
  }, []);

  // 3. 3,500-rock InstancedMesh Asteroid Belt between Mars (~1.52 AU) and Jupiter (~5.2 AU)
  const asteroidData = useMemo(() => {
    const rand = mulberry32(99173);
    const angles = new Float32Array(ASTEROID_COUNT);
    const auRadii = new Float32Array(ASTEROID_COUNT);
    const yOffsets = new Float32Array(ASTEROID_COUNT);
    const scales = new Float32Array(ASTEROID_COUNT * 3);
    const rots = new Float32Array(ASTEROID_COUNT * 3);
    const colors = new Float32Array(ASTEROID_COUNT * 3);

    const baseCol = new THREE.Color();
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      angles[i] = rand() * Math.PI * 2;
      // Main belt peak around 2.2 - 3.3 AU with Gaussian-like spread
      const g = (rand() + rand() + rand()) / 3;
      auRadii[i] = 2.05 + g * 1.65;
      yOffsets[i] = (rand() - 0.5) * 1.85 * (0.4 + Math.abs(g - 0.5));

      const s = 0.026 + Math.pow(rand(), 3.2) * 0.09;
      scales[i * 3] = s * (0.7 + rand() * 0.7);
      scales[i * 3 + 1] = s * (0.6 + rand() * 0.6);
      scales[i * 3 + 2] = s * (0.7 + rand() * 0.7);

      rots[i * 3] = rand() * Math.PI;
      rots[i * 3 + 1] = rand() * Math.PI;
      rots[i * 3 + 2] = rand() * Math.PI;

      const lum = 0.2 + rand() * 0.24;
      baseCol.setRGB(lum * 1.08, lum * 0.99, lum * 0.88);
      colors[i * 3] = baseCol.r;
      colors[i * 3 + 1] = baseCol.g;
      colors[i * 3 + 2] = baseCol.b;
    }

    return { angles, auRadii, yOffsets, scales, rots, colors };
  }, []);

  const asteroidGeom = useMemo(() => new THREE.DodecahedronGeometry(1, 0), []);
  const asteroidMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.92,
        metalness: 0.08,
        flatShading: true,
      }),
    []
  );

  // Initialize asteroid instance transforms & colors
  const lastScaleMixRef = useRef(-1);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = asteroidRef.current;
    if (!mesh) return;
    const col = new THREE.Color();
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      col.setRGB(
        asteroidData.colors[i * 3],
        asteroidData.colors[i * 3 + 1],
        asteroidData.colors[i * 3 + 2]
      );
      mesh.setColorAt(i, col);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [asteroidData]);

  // 4. Optional Ecliptic Polar Grid
  const gridGeometry = useMemo(() => {
    const pts: number[] = [];
    const ringAU = [0.5, 1, 2, 5, 10, 20, 30];
    const segs = 128;
    for (const au of ringAU) {
      const r = mapDistanceScene(au, 0);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        pts.push(Math.cos(a0) * r, -0.04, Math.sin(a0) * r);
        pts.push(Math.cos(a1) * r, -0.04, Math.sin(a1) * r);
      }
    }
    const maxR = mapDistanceScene(32, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push(Math.cos(a) * 6, -0.04, Math.sin(a) * 6);
      pts.push(Math.cos(a) * maxR, -0.04, Math.sin(a) * maxR);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geom;
  }, []);

  const gridMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      milkyWayMat.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      asteroidGeom.dispose();
      asteroidMat.dispose();
      gridGeometry.dispose();
      gridMat.dispose();
    };
  }, [milkyWayMat, starGeometry, starMaterial, asteroidGeom, asteroidMat, gridGeometry, gridMat]);

  useFrame((state, delta) => {
    starMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    starMaterial.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 2);

    // Update asteroid radial positions only when scaleMix animates
    const mix = simRefs.current.scaleMix;
    const mesh = asteroidRef.current;
    if (mesh && Math.abs(mix - lastScaleMixRef.current) > 0.0005) {
      lastScaleMixRef.current = mix;
      for (let i = 0; i < ASTEROID_COUNT; i++) {
        const r = mapDistanceScene(asteroidData.auRadii[i], mix);
        const a = asteroidData.angles[i];
        dummy.position.set(Math.cos(a) * r, asteroidData.yOffsets[i], Math.sin(a) * r);
        dummy.rotation.set(
          asteroidData.rots[i * 3],
          asteroidData.rots[i * 3 + 1],
          asteroidData.rots[i * 3 + 2]
        );
        dummy.scale.set(
          asteroidData.scales[i * 3],
          asteroidData.scales[i * 3 + 1],
          asteroidData.scales[i * 3 + 2]
        );
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Gentle prograde orbital drift of the entire belt
    if (beltGroupRef.current) {
      beltGroupRef.current.rotation.y += delta * 0.008;
    }
  });

  return (
    <group>
      {/* Painterly Milky Way Sky Dome */}
      <mesh material={milkyWayMat} frustumCulled={false}>
        <sphereGeometry args={[520, 48, 32]} />
      </mesh>

      {/* Multi-layered twinkling Starfield */}
      <points geometry={starGeometry} material={starMaterial} frustumCulled={false} />

      {/* 3,500-rock InstancedMesh Asteroid Belt */}
      <group ref={beltGroupRef}>
        <instancedMesh
          ref={asteroidRef}
          args={[asteroidGeom, asteroidMat, ASTEROID_COUNT]}
          frustumCulled={false}
        />
      </group>

      {/* Toggleable Ecliptic Reference Grid */}
      {showGrid && <lineSegments geometry={gridGeometry} material={gridMat} />}
    </group>
  );
};
