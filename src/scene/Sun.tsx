import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getBodySceneRadius } from '../astronomy/ephemeris';
import { BodyId } from '../astronomy/planetsData';
import {
  coronaFragmentShader,
  coronaVertexShader,
  sunFragmentShader,
  sunVertexShader,
} from '../shaders/sunShader';
import { SimulationRefs } from './types';

interface SunProps {
  simRefs: React.MutableRefObject<SimulationRefs>;
  selectedBody: BodyId;
  showLabels: boolean;
  cinemaMode: boolean;
  onSelect: (id: BodyId) => void;
}

export const Sun: React.FC<SunProps> = ({
  simRefs,
  selectedBody,
  showLabels,
  cinemaMode,
  onSelect,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const sunMeshRef = useRef<THREE.Mesh>(null);

  const sunMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: sunVertexShader,
        fragmentShader: sunFragmentShader,
        uniforms: {
          uTime: { value: 0 },
        },
        toneMapped: false,
      }),
    []
  );

  const coronaMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coronaVertexShader,
        fragmentShader: coronaFragmentShader,
        uniforms: {
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        toneMapped: false,
      }),
    []
  );

  const outerGlowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coronaVertexShader,
        fragmentShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float ndotv = max(dot(normalize(-vNormal), normalize(vViewDir)), 0.0);
            float halo = pow(ndotv, 4.6);
            vec3 col = vec3(1.15, 0.56, 0.16) * halo * 0.62;
            gl_FragColor = vec4(col, clamp(halo * 0.55, 0.0, 0.65));
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        toneMapped: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      sunMaterial.dispose();
      coronaMaterial.dispose();
      outerGlowMaterial.dispose();
    };
  }, [sunMaterial, coronaMaterial, outerGlowMaterial]);

  useFrame((state, delta) => {
    const elapsed = state.clock.elapsedTime;
    sunMaterial.uniforms.uTime.value = elapsed;
    coronaMaterial.uniforms.uTime.value = elapsed;

    const r = getBodySceneRadius('sun', simRefs.current.scaleMix);
    if (groupRef.current) {
      groupRef.current.scale.setScalar(r);
    }
    if (sunMeshRef.current) {
      sunMeshRef.current.rotation.y += delta * 0.04;
    }
  });

  const isSelected = selectedBody === 'sun';

  return (
    <group>
      {/* Primary dynamic solar point light casting crisp day/night terminators across all planets */}
      <pointLight
        position={[0, 0, 0]}
        intensity={3.1}
        distance={0}
        decay={0}
        color="#fff6e8"
      />

      <group ref={groupRef}>
        <mesh
          ref={sunMeshRef}
          material={sunMaterial}
          onClick={(e) => {
            e.stopPropagation();
            onSelect('sun');
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[1, 64, 64]} />
        </mesh>

        {/* Inner animated volumetric corona shell */}
        <mesh material={coronaMaterial} scale={1.42}>
          <sphereGeometry args={[1, 48, 48]} />
        </mesh>

        {/* Soft wide outer solar atmosphere halo */}
        <mesh material={outerGlowMaterial} scale={2.45}>
          <sphereGeometry args={[1, 32, 32]} />
        </mesh>

        {showLabels && !cinemaMode && !isSelected && (
          <Html
            position={[0, 1.38, 0]}
            center
            distanceFactor={38}
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'auto' }}
          >
            <button
              type="button"
              onClick={() => onSelect('sun')}
              className={`px-2 py-0.5 rounded-full text-[10px] tracking-[0.18em] uppercase font-medium transition-all duration-200 border whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-amber-400/20 border-amber-300/60 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                  : 'bg-slate-950/60 border-white/10 text-amber-200/80 hover:text-amber-100 hover:border-amber-300/40'
              }`}
            >
              Sun
            </button>
          </Html>
        )}
      </group>
    </group>
  );
};
